# JoziSec Voiceover

Natural AI voices for your videos and words, running in your own browser. Free, no account, nothing you type, record or open is uploaded.

**Open it:** https://jozisec.github.io/voiceover/

- **Narrate a video:** write the script with times, like `(5.4) Hello`. Add captions, remove hidden details, save.
- **Text to speech:** type anything, download MP3 or WAV.
- **15 Studio voices**, tones for a word, a sentence or everything, and voice cloning that needs the person's spoken permission.

## Before you start

Get the voices first. The app can't speak without them.

- **Computer:** Studio voices, one download of 920 MB. Needs Chrome or Edge and a graphics card.
- **Phone:** Light voices, about 75 MB, lower quality.

After that it works without internet. Click **Install app** on the home page to open it like a normal app.

## What it connects to

Only this site, and the official model pages on Hugging Face to download the voices and the word checker. The browser blocks everything else (see the Content-Security-Policy in `index.html`). The Studio voice files and the word checker are pinned to one version and checked against SHA-256 fingerprints before use.

## Built with

| Part | Licence |
|---|---|
| ZONOS3-Mini voices and web engine (Zyphra), with our changes in `source/studio-engine.patch` | Apache-2.0 model, MIT engine |
| Kokoro-82M Light voices | Apache-2.0 |
| FFmpeg (ffmpeg.wasm core) | GPL |
| phonemizer.js with eSpeak NG | GPL-3.0 |
| ONNX Runtime Web | MIT |
| Transformers.js, Whisper tiny | Apache-2.0 |
| Mediabunny | MPL-2.0 |
| Orbitron, Exo 2, Share Tech Mono fonts | OFL |

Licence texts are in `source/licenses`. Source for the GPL parts: [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) and [phonemizer.js](https://github.com/xenova/phonemizer.js).

JoziSec Voiceover itself is GPL-3.0, see `LICENSE`.
