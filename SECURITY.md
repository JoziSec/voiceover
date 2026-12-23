# Security

## Report a problem

Please report security problems privately: open the **Security** tab of this repository and choose **Report a vulnerability**. If that button is missing, open an issue that only says you have a security report, without the details.

## What the app does and doesn't do

- Your videos, words, recordings and cloned voices stay in your browser. There is no server, account, tracking or advertising.
- The page's Content-Security-Policy lets it contact only this site and the official model pages on Hugging Face (`huggingface.co`, `hf.co`). The service worker applies the same rule to background workers and refuses every request that would send something.
- Opening the site and downloading voices are normal web requests, so GitHub and Hugging Face can see your IP address, as with any website.
- The Studio voices and the word checker are pinned to one version and checked against SHA-256 fingerprints before use. Updates of the app are checked file by file against the fingerprints in `sw.js`.
- **Start new** deletes the script and your recordings for that video. Deleting a cloned voice deletes the lines it spoke. Clearing the site's data in your browser removes everything.
- All apps on `jozisec.github.io` share one web address, so browsers let them see each other's stored data. Only JoziSec publishes there.

## Third-party code

These files are unchanged copies from the official npm packages, or builds you can repeat.

| File | From |
|---|---|
| `eng/ffmpeg-core.js`, `.bin` | `@ffmpeg/core` 0.13.0 (the `.bin` is the `.wasm`, gzipped) |
| `eng/mediabunny.mjs` | `mediabunny` 1.66.8, `mediabunny.min.mjs` |
| `eng/ort.webgpu.min.js`, `eng/ort.bin`, `eng/ort-wasm-simd-threaded.asyncify.mjs` | `onnxruntime-web` 1.31.1 (source map line removed; the `.bin` is the `.wasm`, gzipped) |
| `eng/phonemizer.js` | `phonemizer` 1.2.1, `phonemizer.cjs` |
| `eng/ear/ort-wasm-simd-threaded.*` | `onnxruntime-web` 1.31.0-dev.20260914-8d85527a0 |
| `eng/ear/ear.js` | `@huggingface/transformers` 4.3.2: `esbuild source/word-checker-entry.js --bundle --minify --format=esm --alias:onnxruntime-web/webgpu=onnxruntime-web/wasm` |
| `eng/studio/*.js` | Zyphra's ZONOS3-Mini web engine at commit `77a3baf`, with `source/studio-engine.patch` |
