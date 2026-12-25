# The noise cleaner in Clean up sound

`eng/clean/engine.bin` is [DeepFilterNet3](https://github.com/Rikorose/DeepFilterNet) by Hendrik Schröter (MIT or Apache-2.0), built for browsers and packed with gzip. `eng/clean/model.bin` is the project's own `models/DeepFilterNet3_onnx.tar.gz`, unchanged.

To build it yourself:

1. Get DeepFilterNet at commit `7b14b895fe7fc42cab72b4a4c1e49c982bd6404b` into `../dfn`.
2. Get the crate `tract-linalg` 0.21.4 into `../linalg` and apply `tract-linalg-0.21.4.patch`. It makes two loops use the browser's SIMD instructions, the results stay the same.
3. Run `cargo build --release --lib --target wasm32-unknown-unknown` (Rust 1.97).
4. Run `wasm-opt -O2 --strip-debug --strip-producers` with the SIMD, bulk memory and other default Rust features enabled, then `gzip -9n`.

The parts it is made from, with their licences, are in `THIRD_PARTY.md`.
