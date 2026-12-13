mod activity;
mod chrome;
mod server;
mod state;

use std::{
    env,
    process::{Command, ExitCode},
};

fn main() -> Result<ExitCode, Box<dyn std::error::Error>> {
    let mut args = env::args().skip(1);
    match args.next().as_deref() {
        Some("serve") => {
            let _server = server::start(4280, false)?;
            loop {
                std::thread::park()
            }
        }
        Some("test") => {
            let (origin, _) = server::start(0, true)?;
            let mut files: Vec<_> = args.collect();
            if files.is_empty() {
                files = vec!["tests".into(), "integration".into()]
            }
            let status = Command::new("risp")
                .arg("test")
                .args(files)
                .env("OKIMOCHI_SERVER", env::current_exe()?)
                .env("OKIMOCHI_ORIGIN", origin)
                .env("no_proxy", "localhost,127.0.0.1")
                .env("NO_PROXY", "localhost,127.0.0.1")
                .status()?;
            return Ok(ExitCode::from(status.code().unwrap_or(1) as u8));
        }
        Some("simulate") => {
            let data = serde_json::from_str(&args.next().ok_or("missing fixture")?)?;
            println!("{}", activity::simulate(&data));
        }
        Some("chrome") => {
            let actions: Vec<String> =
                serde_json::from_str(&args.next().ok_or("missing commands")?)?;
            println!("{}", chrome::run(actions)?);
        }
        _ => return Err("Use risp tasks serve or risp tasks test".into()),
    }
    Ok(ExitCode::SUCCESS)
}
