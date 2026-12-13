//! Runtime state shared by requests and the 20 Hz sampling thread.
//! Test instances have a virtual time offset and never read desktop inputs.
use crate::activity::{self, Sampler};
use serde_json::{json, Value};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

pub type Reply = Result<Value, u16>;

fn secret<const N: usize>() -> String {
    let mut bytes = [0; N];
    getrandom::fill(&mut bytes).expect("OS random source unavailable");
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn matches(value: &Value, secret: &str) -> bool {
    let Some(s) = value.as_str() else {
        return false;
    };
    s.len() == secret.len()
        && s.bytes()
            .zip(secret.bytes())
            .fold(0, |diff, (a, b)| diff | (a ^ b))
            == 0
}

fn valid_id(value: &Value) -> bool {
    value.as_str().is_some_and(|s| {
        (1..=64).contains(&s.len())
            && s.as_bytes()[0].is_ascii_alphanumeric()
            && s.bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"_.-".contains(&b))
    })
}

fn valid_snapshot(data: &Value) -> bool {
    let Some(fields) = data.as_object() else {
        return false;
    };
    if data["version"].as_u64() != Some(1) || !valid_id(&data["target"]) {
        return false;
    }
    for (name, v) in fields {
        let valid = match name.as_str() {
            "version" | "target" => true,
            "revision" | "scene" | "object" => valid_id(v),
            "clear" => v == true,
            "positionMs" => v.as_u64().is_some_and(|n| n <= 604_800_000),
            _ => false,
        };
        if !valid {
            return false;
        }
    }
    let snapshot = ["scene", "object", "positionMs"]
        .iter()
        .any(|key| fields.contains_key(*key));
    snapshot != fields.contains_key("clear")
}

struct Relay {
    reader: String,
    code: String,
    target: Option<(String, Option<String>)>,
    start: u64,
    expires: u64,
    events: Vec<Value>,
    count: usize,
    overflow: bool,
}

impl Relay {
    fn publish(&mut self, mut event: Value, now: u64) -> Reply {
        if !matches(&event["code"], &self.code) {
            return Err(403);
        }
        event.as_object_mut().unwrap().remove("code");
        if !valid_snapshot(&event) {
            return Err(400);
        }
        let id = (
            event["target"].as_str().unwrap().to_owned(),
            event["revision"].as_str().map(str::to_owned),
        );
        if self.target.as_ref().is_some_and(|prev| prev != &id) {
            return Err(409);
        }
        if self.count >= 2000 {
            self.overflow = true;
            return Err(429);
        }
        self.target = Some(id);
        event["atMs"] = json!(now - self.start);
        self.events.push(event);
        self.count += 1;
        Ok(json!({"ok":true}))
    }
}

struct Capture {
    token: String,
    sampler: Sampler,
    last: u64,
    timeout: u64,
}

pub struct State {
    origin: Instant,
    offset: u64,
    fixture: bool,
    pub available: bool,
    relay: Option<Relay>,
    activity: Option<Capture>,
}

impl State {
    pub fn new(fixture: bool) -> Self {
        Self {
            origin: Instant::now(),
            offset: 0,
            fixture,
            available: fixture || activity::available(),
            relay: None,
            activity: None,
        }
    }

    fn expire(&mut self) -> u64 {
        let now = self.origin.elapsed().as_millis() as u64 + self.offset;
        if self
            .activity
            .as_ref()
            .is_some_and(|s| now - s.last >= s.timeout)
        {
            self.activity = None
        }
        if self.relay.as_ref().is_some_and(|s| now >= s.expires) {
            self.relay = None
        }
        now
    }

    pub fn tick(&mut self) {
        self.expire();
        if self
            .activity
            .as_mut()
            .is_some_and(|s| s.sampler.sample().is_err())
        {
            self.activity = None
        }
    }

    pub fn handle(&mut self, path: &str, data: Value) -> Reply {
        let now = self.expire();
        let fields = data.as_object().ok_or(400u16)?;
        match path {
            "/activity/start" => {
                if !self.available {
                    return Err(503);
                }
                let (Some(mouse), Some(keys), Some(background)) = (
                    data["mouse"].as_bool(),
                    data["keys"].as_bool(),
                    data["background"].as_bool(),
                ) else {
                    return Err(400);
                };
                if fields.len() != 3 || !(mouse || keys) {
                    return Err(400);
                }
                if self.activity.is_some() {
                    return Err(409);
                }
                let sampler = Sampler::new(mouse, keys, self.fixture).map_err(|_| 503u16)?;
                let token = secret::<32>();
                let result = json!({"token":token});
                self.activity = Some(Capture {
                    token,
                    sampler,
                    last: now,
                    timeout: if background { 75000 } else { 12000 },
                });
                Ok(result)
            }
            "/activity/window" | "/activity/stop" => {
                if !self.available {
                    return Err(503);
                }
                let capture = self.activity.as_mut().ok_or(403u16)?;
                if fields.len() != 1 || !matches(&data["token"], &capture.token) {
                    return Err(403);
                }
                let Ok(mut sample) = capture.sampler.take() else {
                    self.activity = None;
                    return Err(503);
                };
                sample["ms"] = json!((now - capture.last).max(1));
                capture.last = now;
                if path.ends_with("stop") {
                    self.activity = None
                }
                Ok(sample)
            }
            "/context/start" => {
                if !fields.is_empty() {
                    return Err(400);
                }
                if self.relay.is_some() {
                    return Err(409);
                }
                let reader = secret::<32>();
                let code = secret::<6>().to_uppercase();
                let epoch = SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_millis() as u64;
                let result = json!({"token":reader,"code":code,"startedMs":epoch});
                self.relay = Some(Relay {
                    reader,
                    code,
                    target: None,
                    start: now,
                    expires: now + 75000,
                    count: 0,
                    overflow: false,
                    events: vec![],
                });
                Ok(result)
            }
            "/context/publish" => self.relay.as_mut().ok_or(403u16)?.publish(data, now),
            "/context/window" | "/context/stop" => {
                let relay = self.relay.as_mut().ok_or(403u16)?;
                if fields.len() != 1 || !matches(&data["token"], &relay.reader) {
                    return Err(403);
                }
                let mut result = json!({"events":std::mem::take(&mut relay.events)});
                if relay.overflow {
                    result["overflow"] = json!(true)
                }
                relay.expires = now + 75000;
                if path.ends_with("stop") {
                    self.relay = None
                }
                Ok(result)
            }
            "/fixture/reset" if self.fixture => {
                *self = Self::new(true);
                self.available = data["available"] != false;
                Ok(json!({}))
            }
            "/fixture/advance" if self.fixture => {
                self.offset += data["ms"]
                    .as_u64()
                    .filter(|t| *t <= 604800000)
                    .ok_or(400u16)?;
                self.expire();
                Ok(json!({}))
            }
            "/fixture/fill" if self.fixture => {
                let relay = self.relay.as_mut().ok_or(403u16)?;
                let n = data["count"]
                    .as_u64()
                    .filter(|t| *t <= 2000)
                    .ok_or(400u16)?;
                for i in 0..n {
                    relay.publish(
                        json!({"code":relay.code, "version":1,"target":"game-1","positionMs":i}),
                        now,
                    )?;
                }
                Ok(json!({}))
            }
            _ => Err(404),
        }
    }
}
