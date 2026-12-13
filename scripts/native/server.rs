//! Loopback preview. A connection handles one request and closes.
use crate::state::{Reply, State};
use serde::de::{self, Deserializer, MapAccess, Visitor};
use serde_json::{Map, Value};
use std::{
    fmt, fs,
    io::{self, Read, Write},
    net::{TcpListener, TcpStream},
    path::Path,
    sync::{Arc, Mutex},
    thread,
    time::Duration,
};

type Shared = Arc<Mutex<State>>;

pub fn start(port: u16, fixture: bool) -> io::Result<(String, Shared)> {
    let listener = TcpListener::bind(("127.0.0.1", port))?;
    let port = listener.local_addr()?.port();
    let state = Arc::new(Mutex::new(State::new(fixture)));
    let sampler = state.clone();
    thread::spawn(move || loop {
        thread::sleep(Duration::from_millis(50));
        sampler.lock().unwrap().tick();
    });
    let live = state.clone();
    thread::spawn(move || {
        for client in listener.incoming().flatten() {
            let state = live.clone();
            thread::spawn(move || {
                let _ = serve(client, port, &state);
            });
        }
    });
    Ok((format!("http://127.0.0.1:{port}"), state))
}

fn send(
    stream: &mut TcpStream,
    status: u16,
    mime: &str,
    body: &[u8],
    head: bool,
    mac: bool,
) -> io::Result<()> {
    let reason = match status {
        200 => "OK",
        403 => "Forbidden",
        404 => "Not Found",
        409 => "Conflict",
        429 => "Too Many Requests",
        503 => "Service Unavailable",
        _ => "Bad Request",
    };
    write!(stream,"HTTP/1.1 {status} {reason}\r\nConnection: close\r\nContent-Type: {mime}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Frame-Options: DENY\r\nX-Content-Type-Options: nosniff\r\n",body.len())?;
    if head {
        write!(stream, "X-Okimochi-Context: 1\r\n")?;
        if mac {
            write!(stream, "X-Okimochi-Activity: macos-v1\r\n")?
        }
    }
    write!(stream, "\r\n")?;
    if !head {
        stream.write_all(body)?
    }
    Ok(())
}

fn asset(path: &str) -> Option<(&'static str, Vec<u8>)> {
    let path = path.split('?').next()?.strip_prefix('/')?;
    let name = if path.is_empty() { "index.html" } else { path };
    let root = Path::new("public").canonicalize().ok()?;
    let file = root.join(name).canonicalize().ok()?;
    if !file.starts_with(&root) || !file.is_file() {
        return None;
    }
    let mime = match file.extension()?.to_str()? {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css",
        "js" | "mjs" => "text/javascript",
        "svg" => "image/svg+xml",
        "wasm" => "application/wasm",
        "ttf" => "font/ttf",
        "json" => "application/json",
        "md" | "txt" => "text/plain; charset=utf-8",
        "onnx" => "application/octet-stream",
        _ => return None,
    };
    Some((mime, fs::read(file).ok()?))
}

// All supported requests are flat objects. Reject duplicate keys rather
// than accepting a different value from the one a publisher checked.
struct Unique;
impl<'de> Visitor<'de> for Unique {
    type Value = Value;
    fn expecting(&self, f: &mut fmt::Formatter) -> fmt::Result {
        f.write_str("a JSON object")
    }
    fn visit_map<A: MapAccess<'de>>(self, mut entries: A) -> Result<Value, A::Error> {
        let mut obj = Map::new();
        while let Some((k, v)) = entries.next_entry::<String, Value>()? {
            if obj.insert(k, v).is_some() {
                return Err(de::Error::custom("duplicate key"));
            }
        }
        Ok(Value::Object(obj))
    }
}

fn post(
    stream: &mut TcpStream,
    path: &str,
    headers: &[httparse::Header],
    body: &[u8],
    port: u16,
    state: &Shared,
) -> Reply {
    let mut h = std::collections::HashMap::new();
    for field in headers {
        let key = field.name.to_ascii_lowercase();
        if matches!(
            key.as_str(),
            "host"
                | "origin"
                | "sec-fetch-site"
                | "content-type"
                | "x-okimochi"
                | "content-length"
                | "transfer-encoding"
        ) {
            let value = std::str::from_utf8(field.value).map_err(|_| 403u16)?;
            if h.insert(key, value).is_some() {
                return Err(403);
            }
        }
    }
    let host = h.get("host").copied().unwrap_or("");
    if !(host == format!("127.0.0.1:{port}") || host == format!("localhost:{port}"))
        || h.contains_key("transfer-encoding")
        || !h.get("content-type").is_some_and(|s| {
            s.split(';')
                .next()
                .unwrap_or("")
                .trim()
                .eq_ignore_ascii_case("application/json")
        })
    {
        return Err(403);
    }
    let native = path == "/context/publish";
    if native {
        if h.contains_key("origin") || h.contains_key("sec-fetch-site") {
            return Err(403);
        }
    } else if h.get("origin").copied() != Some(format!("http://{host}").as_str())
        || h.get("sec-fetch-site").is_some_and(|s| *s != "same-origin")
        || h.get("x-okimochi") != Some(&"companion")
    {
        return Err(403);
    }
    let size = h
        .get("content-length")
        .filter(|s| s.bytes().all(|b| b.is_ascii_digit()))
        .and_then(|s| s.parse::<usize>().ok())
        .ok_or(400u16)?;
    if !(1..=if native { 1024 } else { 512 }).contains(&size) || body.len() > size {
        return Err(400);
    }
    let mut data = vec![0; size];
    data[..body.len()].copy_from_slice(body);
    stream
        .read_exact(&mut data[body.len()..])
        .map_err(|_| 400u16)?;
    let mut decoder = serde_json::Deserializer::from_slice(&data);
    let value = (&mut decoder).deserialize_map(Unique).map_err(|_| 400u16)?;
    decoder.end().map_err(|_| 400u16)?;
    state.lock().unwrap().handle(path, value)
}

fn serve(mut stream: TcpStream, port: u16, state: &Shared) -> io::Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(4)))?;
    stream.set_write_timeout(Some(Duration::from_secs(15)))?;
    let mut buffer = [0u8; 16384];
    let mut used = 0;
    loop {
        let n = stream.read(&mut buffer[used..])?;
        if n == 0 {
            return Ok(());
        }
        used += n;
        let mut fields = [httparse::EMPTY_HEADER; 96];
        let mut request = httparse::Request::new(&mut fields);
        let length = match request.parse(&buffer[..used]) {
            Ok(httparse::Status::Complete(len)) => len,
            Ok(httparse::Status::Partial) if used < buffer.len() => continue,
            _ => return send(&mut stream, 400, "text/plain", b"", false, false),
        };
        let path = request.path.unwrap_or("");
        if request.method == Some("POST") {
            let (status, bytes) = match post(
                &mut stream,
                path,
                request.headers,
                &buffer[length..used],
                port,
                state,
            ) {
                Ok(value) => (200, value.to_string()),
                Err(status) => (status, "{}".to_owned()),
            };
            return send(
                &mut stream,
                status,
                "application/json",
                bytes.as_bytes(),
                false,
                false,
            );
        }
        let head = request.method == Some("HEAD");
        if head || request.method == Some("GET") {
            if let Some((mime, bytes)) = asset(path) {
                let mac = head && state.lock().unwrap().available;
                return send(&mut stream, 200, mime, &bytes, head, mac);
            }
        }
        return send(&mut stream, 404, "text/plain", b"", head, false);
    }
}
