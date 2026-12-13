//! Opt-in macOS activity adapter. The keyboard API exposes one aggregate
//! counter. Pointer coordinates are retained only until the next sample.
use serde_json::{json, Value};

#[derive(Clone, Copy)]
struct Point {
    display: u32,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

impl Point {
    fn on_display(
        display: u32,
        global: (f64, f64),
        origin: (f64, f64),
        size: (f64, f64),
    ) -> Option<Self> {
        let (width, height) = size;
        let (x, y) = (global.0 - origin.0, global.1 - origin.1);
        (width > 0.0 && height > 0.0 && (0.0..=width).contains(&x) && (0.0..=height).contains(&y))
            .then_some(Self {
                display,
                x,
                y,
                width,
                height,
            })
    }
}

// Checking for this adapter makes no calls to desktop services.
pub fn available() -> bool {
    cfg!(all(target_os = "macos", target_pointer_width = "64"))
}

#[cfg(all(target_os = "macos", target_pointer_width = "64"))]
mod quartz {
    use super::Point;
    use std::ffi::c_void;
    use std::ptr;

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct CGPoint {
        x: f64,
        y: f64,
    }
    #[repr(C)]
    struct CGRect {
        origin: CGPoint,
        width: f64,
        height: f64,
    }

    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGEventSourceCounterForEventType(source: i32, kind: u32) -> u32;
        fn CGEventCreate(source: *const c_void) -> *const c_void;
        fn CGEventGetLocation(event: *const c_void) -> CGPoint;
        fn CGGetActiveDisplayList(limit: u32, displays: *mut u32, count: *mut u32) -> i32;
        fn CGGetDisplaysWithPoint(
            point: CGPoint,
            limit: u32,
            displays: *mut u32,
            count: *mut u32,
        ) -> i32;
        fn CGDisplayBounds(display: u32) -> CGRect;
    }
    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        fn CFRelease(object: *const c_void);
    }

    pub fn keys() -> u32 {
        // Combined session state, key-down count. No key events or text.
        unsafe { CGEventSourceCounterForEventType(0, 10) }
    }

    pub fn displays() -> Vec<u32> {
        let mut count = 0;
        unsafe {
            if CGGetActiveDisplayList(0, ptr::null_mut(), &mut count) != 0 || count == 0 {
                return vec![];
            }
            let mut ids = vec![0; count as usize];
            if CGGetActiveDisplayList(count, ids.as_mut_ptr(), &mut count) != 0 {
                return vec![];
            }
            ids.truncate(count as usize);
            ids
        }
    }

    pub fn pointer() -> Option<Point> {
        unsafe {
            let event = CGEventCreate(ptr::null());
            if event.is_null() {
                return None;
            }
            let p = CGEventGetLocation(event);
            CFRelease(event);
            let (mut display, mut count) = (0, 0);
            if CGGetDisplaysWithPoint(p, 1, &mut display, &mut count) != 0 || count == 0 {
                return None;
            }
            let r = CGDisplayBounds(display);
            Point::on_display(
                display,
                (p.x, p.y),
                (r.origin.x, r.origin.y),
                (r.width, r.height),
            )
        }
    }
}

// Fixtures use the same sampling and interval logic as desktop sessions.
// Exhausted data holds its last value so timer scheduling cannot change totals.
enum Source {
    #[cfg(all(target_os = "macos", target_pointer_width = "64"))]
    Desktop,
    Fixture {
        data: Value,
        reads: [usize; 3],
    },
}

impl Source {
    fn fixture(data: Value) -> Self {
        Self::Fixture {
            data,
            reads: [0; 3],
        }
    }

    fn desktop() -> Option<Self> {
        #[cfg(all(target_os = "macos", target_pointer_width = "64"))]
        return Some(Self::Desktop);
        #[cfg(not(all(target_os = "macos", target_pointer_width = "64")))]
        None
    }

    fn displays(&mut self) -> Vec<u32> {
        match self {
            #[cfg(all(target_os = "macos", target_pointer_width = "64"))]
            Self::Desktop => quartz::displays(),
            Self::Fixture { data, reads } => {
                reads[0] += 1;
                data["displays"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(|d| u32::try_from(d.as_u64()?).ok())
                    .collect()
            }
        }
    }

    fn next<'a>(input: &'a Value, index: &mut usize) -> Option<&'a Value> {
        let i = *index;
        *index += 1;
        let values = input.as_array()?;
        values.get(i).or_else(|| values.last())
    }

    fn pointer(&mut self) -> Option<Point> {
        match self {
            #[cfg(all(target_os = "macos", target_pointer_width = "64"))]
            Self::Desktop => quartz::pointer(),
            Self::Fixture { data, reads } => {
                let p = Self::next(&data["pointers"], &mut reads[1])?;
                Point::on_display(
                    u32::try_from(p[0].as_u64()?).ok()?,
                    (p[1].as_f64()?, p[2].as_f64()?),
                    (
                        p[5].as_f64().unwrap_or_default(),
                        p[6].as_f64().unwrap_or_default(),
                    ),
                    (p[3].as_f64()?, p[4].as_f64()?),
                )
            }
        }
    }

    fn keys(&mut self) -> Result<u32, ()> {
        match self {
            #[cfg(all(target_os = "macos", target_pointer_width = "64"))]
            Self::Desktop => Ok(quartz::keys()),
            Self::Fixture { data, reads } => {
                let count = Self::next(&data["counters"], &mut reads[2])
                    .and_then(Value::as_u64)
                    .ok_or(())?;
                u32::try_from(count).map_err(|_| ())
            }
        }
    }
}

pub struct Sampler {
    source: Source,
    mouse: bool,
    screens: Vec<u32>,
    last: Option<Point>,
    distance: f64,
    count: Option<u32>,
}

impl Sampler {
    pub fn new(mouse: bool, keys: bool, fixture: bool) -> Result<Self, ()> {
        let source = if fixture {
            Some(Source::fixture(json!({
                "displays":[99,44],
                "pointers":[[44,10,20,1000,500],[44,310,420,1000,500]],
                "counters":[140,144,146]
            })))
        } else {
            Source::desktop()
        };
        Self::start(mouse, keys, source)
    }

    fn start(mouse: bool, keys: bool, source: Option<Source>) -> Result<Self, ()> {
        let mut source = source.ok_or(())?;
        let screens = if mouse { source.displays() } else { vec![] };
        let count = if keys { Some(source.keys()?) } else { None };
        let mut sampler = Self {
            source,
            mouse,
            screens,
            last: None,
            distance: 0.0,
            count,
        };
        sampler.sample()?;
        Ok(sampler)
    }

    pub fn sample(&mut self) -> Result<(), ()> {
        if !self.mouse {
            return Ok(());
        }
        let before = self.last;
        self.last = self.source.pointer();
        if let Some(now) = self.last {
            if !self.screens.contains(&now.display) {
                self.screens.push(now.display);
            }
            // Never measure across a display change, resize or missing sample.
            if let Some(old) = before {
                if old.display == now.display && old.width == now.width && old.height == now.height
                {
                    self.distance += (now.x - old.x).hypot(now.y - old.y);
                }
            }
        }
        Ok(())
    }

    pub fn take(&mut self) -> Result<Value, ()> {
        let mut result = json!({});
        if self.mouse {
            self.sample()?;
            result["distance"] = json!(self.distance.round_ties_even() as u64);
            self.distance = 0.0;
            if let Some(p) = self.last {
                let index = self
                    .screens
                    .iter()
                    .position(|id| *id == p.display)
                    .ok_or(())?;
                result["screen"] = json!(index + 1);
                result["xPct"] = json!((100.0 * p.x / p.width).round_ties_even() as u32);
                result["yPct"] = json!((100.0 * p.y / p.height).round_ties_even() as u32);
            }
        }
        if let Some(previous) = self.count {
            let current = self.source.keys()?;
            // Preserve small UInt32 wraps but ignore a backward reset.
            let delta = current.wrapping_sub(previous);
            result["keys"] = json!(if delta < (1 << 31) { delta } else { 0 });
            self.count = Some(current);
        }
        Ok(result)
    }
}

// CLI fixture for Risp. Each step is the number of timer samples immediately
// before one window boundary. This path can never construct a desktop source.
pub fn simulate(data: &Value) -> Value {
    let source = (data["unavailable"] != true).then(|| Source::fixture(data.clone()));
    let Ok(mut sampler) = Sampler::start(data["mouse"] == true, data["keys"] == true, source)
    else {
        return json!({"available":false});
    };
    let mut windows = vec![];
    for step in data["steps"].as_array().into_iter().flatten() {
        let Some(n) = step.as_u64().filter(|n| *n <= 10000) else {
            return Value::Null;
        };
        for _ in 0..n {
            if sampler.sample().is_err() {
                return Value::Null;
            }
        }
        let Ok(window) = sampler.take() else {
            return Value::Null;
        };
        windows.push(window);
    }
    match sampler.source {
        Source::Fixture { reads, .. } => json!({"reads":reads, "windows":windows}),
        #[cfg(all(target_os = "macos", target_pointer_width = "64"))]
        Source::Desktop => unreachable!(),
    }
}
