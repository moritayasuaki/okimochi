#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
trap 'rm -f "$work/engine.rs" "$work/bridge.rs"; rmdir "$work"' EXIT
risp check src/engine.risp
risp emit src/engine.risp evaluate '(string "{}")' > "$work/engine.rs"
# Expose only the pure function selected by the generated CLI's entry point.
symbol="$(sed -nE 's/^ +write_return\((g[0-9]+)\(h0\)\)$/\1/p' "$work/engine.rs")"
test -n "$symbol" || { echo "Unrecognized Risp compiler output" >&2; exit 1; }
echo "pub(super) fn process(input: String) -> String { $symbol(input) }" >> "$work/engine.rs"
cp scripts/bridge.rs "$work/bridge.rs"
rustc --edition=2021 --crate-type cdylib --target wasm32-unknown-unknown -C opt-level=s -C strip=symbols "$work/bridge.rs" -o public/feedback.wasm
