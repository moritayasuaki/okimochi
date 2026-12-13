// The compiled Risp module retains forbid(unsafe_code). This module provides
// the browser's UTF-8 buffer and three plain WebAssembly exports.
mod engine;
use std::cell::RefCell;

thread_local! { static BUFFER: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) }; }

#[no_mangle]
pub extern "C" fn allocate(n: usize) -> *mut u8 {
    BUFFER.with_borrow_mut(|buf| {
        buf.resize(n, 0);
        buf.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn evaluate() -> usize {
    BUFFER.with_borrow_mut(|buf| {
        let input = String::from_utf8(std::mem::take(buf)).unwrap_or_default();
        *buf = engine::process(input).into_bytes();
        buf.len()
    })
}

#[no_mangle]
pub extern "C" fn result() -> *const u8 {
    BUFFER.with_borrow(|buf| buf.as_ptr())
}
