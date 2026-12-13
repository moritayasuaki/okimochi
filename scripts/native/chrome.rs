//! Minimal Chrome transport for Risp browser tests. A private pipe and a
//! temporary profile keep the tests separate from the user's open tabs.
use crate::server;
use serde_json::{json, Value};
use std::{
    env,
    error::Error,
    io::{BufRead, BufReader, Write},
    os::{
        fd::{AsRawFd, FromRawFd, OwnedFd},
        unix::{net::UnixStream, process::CommandExt},
    },
    process::{Child, Command, Stdio},
    thread,
    time::{Duration, Instant},
};

type Result<T> = std::result::Result<T, Box<dyn Error>>;

struct Browser {
    process: Child,
    pipe: BufReader<UnixStream>,
    seq: u32,
    session: Value,
    _profile: tempfile::TempDir,
}

impl Drop for Browser {
    fn drop(&mut self) {
        let _ = self
            .pipe
            .get_mut()
            .write_all(b"{\"id\":0,\"method\":\"Browser.close\"}\0");
        for _ in 0..30 {
            if let Ok(Some(_)) = self.process.try_wait() {
                return;
            }
            thread::sleep(Duration::from_millis(20))
        }
        let _ = self.process.kill();
        let _ = self.process.wait();
    }
}

impl Browser {
    fn launch() -> Result<Self> {
        let exe = env::var("OKIMOCHI_CHROME").unwrap_or_else(|_| {
            if cfg!(target_os = "macos") {
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome".into()
            } else {
                "google-chrome".into()
            }
        });
        let profile = tempfile::tempdir()?;
        let (controller, peer) = UnixStream::pair()?;
        controller.set_read_timeout(Some(Duration::from_secs(15)))?;
        let mut cmd = Command::new(&exe);
        cmd.args([
            "--headless",
            "--remote-debugging-pipe",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-background-networking",
            "--disable-sync",
            "--mute-audio",
            "--autoplay-policy=no-user-gesture-required",
        ])
        .arg(format!("--user-data-dir={}", profile.path().display()))
        .arg("about:blank")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
        // Chrome reads fd 3 and writes fd 4. Duplicate a descriptor above
        // both slots, then install it in the child using only dup2.
        let fd = unsafe { libc::fcntl(peer.as_raw_fd(), libc::F_DUPFD_CLOEXEC, 5) };
        if fd < 0 {
            return Err(std::io::Error::last_os_error().into());
        }
        let endpoint = unsafe { OwnedFd::from_raw_fd(fd) };
        unsafe {
            cmd.pre_exec(move || {
                if libc::dup2(fd, 3) < 0 || libc::dup2(fd, 4) < 0 {
                    return Err(std::io::Error::last_os_error());
                }
                Ok(())
            });
        }
        let process = cmd.spawn().map_err(|e| {
            format!("Cannot launch {exe}. Set OKIMOCHI_CHROME to your Chrome executable. {e}")
        })?;
        drop(endpoint);
        drop(peer);
        let mut b = Self {
            process,
            pipe: BufReader::new(controller),
            seq: 0,
            session: Value::Null,
            _profile: profile,
        };
        let target = b.call("Target.createTarget", json!({"url":"about:blank"}))?;
        let attach = b.call(
            "Target.attachToTarget",
            json!({"targetId":target["targetId"],"flatten":true}),
        )?;
        b.session = attach["sessionId"].clone();
        b.call("Runtime.enable", json!({}))?;
        b.call("Page.enable", json!({}))?;
        b.call(
            "Page.addScriptToEvaluateOnNewDocument",
            json!({"source":include_str!("../../support/dom.js")}),
        )?;
        b.viewport(1320, 940)?;
        Ok(b)
    }

    fn call(&mut self, method: &str, params: Value) -> Result<Value> {
        self.seq += 1;
        let mut packet = json!({"id":self.seq,"method":method,"params":params});
        if !self.session.is_null() {
            packet["sessionId"] = self.session.clone()
        }
        let pipe = self.pipe.get_mut();
        write!(pipe, "{packet}\0")?;
        loop {
            let mut buffer = vec![];
            if self.pipe.read_until(0, &mut buffer)? == 0 {
                return Err("Chrome closed the test pipe".into());
            }
            buffer.pop();
            let response: Value = serde_json::from_slice(&buffer)?;
            if response["method"] == "Runtime.exceptionThrown" {
                return Err(format!(
                    "Browser exception: {}",
                    response["params"]["exceptionDetails"]
                )
                .into());
            }
            if response["id"] != self.seq {
                continue;
            }
            if !response["error"].is_null() {
                return Err(response["error"].to_string().into());
            }
            return Ok(response["result"].clone());
        }
    }

    fn viewport(&mut self, w: u32, h: u32) -> Result<()> {
        self.call(
            "Emulation.setDeviceMetricsOverride",
            json!({"width":w,"height":h,"deviceScaleFactor":1,"mobile":false}),
        )?;
        Ok(())
    }

    fn eval(&mut self, expr: &str) -> Result<String> {
        let script = format!("(async()=>String(await ({expr})))()");
        let result=self.call("Runtime.evaluate",json!({"expression":script,"awaitPromise":true,"returnByValue":true,"userGesture":true}))?;
        if !result["exceptionDetails"].is_null() {
            return Err(format!(
                "{} in {expr}",
                result["exceptionDetails"]["exception"]["description"]
            )
            .into());
        }
        Ok(result["result"]["value"]
            .as_str()
            .unwrap_or_default()
            .to_owned())
    }

    fn wait(&mut self, expr: &str) -> Result<()> {
        let start = Instant::now();
        while self.eval(&format!("Boolean({expr})"))? != "true" {
            if start.elapsed() > Duration::from_secs(6) {
                return Err(format!("Timed out waiting for {expr}").into());
            }
            thread::sleep(Duration::from_millis(25));
        }
        Ok(())
    }

    fn navigate(&mut self, url: String) -> Result<()> {
        self.call("Page.navigate", json!({"url":url}))?;
        let start = Instant::now();
        while self.eval(&format!("location.href==={}&&document.readyState==='complete'&&typeof window.$==='function'",json!(url))).unwrap_or_default()!="true" {
            if start.elapsed()>Duration::from_secs(10){return Err(format!("Could not open {url}").into())}
            thread::sleep(Duration::from_millis(25));
        }
        if url.contains("/example.html") {
            self.wait("$('#launcher')")?
        } else if !url.contains("/protocol.html") {
            self.wait("$('#mouse')")?
        }
        Ok(())
    }
}

pub fn run(actions: Vec<String>) -> Result<Value> {
    let (origin, fixture) = server::start(0, true)?;
    let mut b = Browser::launch()?;
    let mut output = json!({});
    for action in actions {
        let (kind, arg) = action.split_once(' ').ok_or("missing action argument")?;
        match kind {
            "visit" if arg.starts_with('/') => b.navigate(format!("{origin}{arg}"))?,
            "click" => {
                let selector = json!(arg);
                b.wait(&format!("visible({selector})&&!$({selector}).disabled"))?;
                b.eval(&format!("$({selector}).click()"))?;
            }
            "select" => {
                let (selector, value) = arg.split_once('\n').ok_or("missing option")?;
                let s = json!(selector);
                b.wait(&format!("visible({s})"))?;
                b.eval(&format!("(el=>{{el.value={};for(const event of ['input','change'])el.dispatchEvent(new Event(event,{{bubbles:true}}))}})($({s}))",json!(value)))?;
            }
            "js" => {
                b.eval(&format!("void (await ({arg}))"))?;
            }
            "wait" => b.wait(arg)?,
            "observe" => {
                let (name, expr) = arg.split_once('\n').ok_or("missing observation")?;
                output[name] = json!(b.eval(expr)?);
            }
            "viewport" => {
                let (w, h) = arg.split_once(' ').ok_or("missing height")?;
                b.viewport(w.parse()?, h.parse()?)?;
            }
            "delay" => thread::sleep(Duration::from_millis(arg.parse()?)),
            "publish" => {
                let code = b.eval("$('#pair-code').textContent")?;
                let mut snapshot: Value = serde_json::from_str(arg)?;
                snapshot["code"] = json!(code);
                fixture
                    .lock()
                    .unwrap()
                    .handle("/context/publish", snapshot)
                    .map_err(|s| format!("Fixture publisher returned {s}"))?;
            }
            _ => return Err(format!("Unknown action: {kind}").into()),
        }
    }
    Ok(output)
}
