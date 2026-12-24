# JoziSec Voiceover

Natural AI voices for your videos and words, running in your own browser. Free, no account, nothing you type, record or open is uploaded.

**Open it:** https://jozisec.github.io/voiceover/

- **Narrate a video:** write the script with times, like `(5.4) Hello`. Add captions, remove hidden details, save.
- **Text to speech:** type anything, download MP3 or WAV.
- **15 Studio voices**, tones for a word, a sentence or everything, and voice cloning that needs the person's spoken permission.

## Before you start

Get the voices first. The app can't speak without them.

- **Computer:** Studio voices, one download of 920 MB. Needs Chrome or Edge and a graphics card.
- **Phone:** 6 Light voices (Maverick, Savannah, Rupert, Imogen, Jeet, Ananya), about 57 MB. Smaller and simpler than the Studio voices, and made to sound like them.

After that it works without internet. Click **Install app** on the home page to open it like a normal app.

## What it connects to

Only this site, and the official model pages on Hugging Face to download the voices and the word checker. The browser blocks everything else (see the Content-Security-Policy in `index.html`). The Studio voice files and the word checker are pinned to one version and checked against SHA-256 fingerprints before use.

## Built with

| Part | Licence |
|---|---|
| ZONOS3-Mini voices and web engine (Zyphra), with our changes in `source/studio-engine.patch` | Apache-2.0 model, MIT engine |
| Phonon 31M engine for the Light voices (Gradium), unchanged | Apache-2.0 model, MIT or Apache-2.0 engine |
| The six Light voices, made by us to sound like the Studio voices, see `source/phone-voices` | Apache-2.0 |
| Lachlan, made by us from two voices of Kyutai's [voice donation project](https://huggingface.co/kyutai/tts-voices) | CC0 |
| FFmpeg (ffmpeg.wasm core) | GPL |
| ONNX Runtime Web, for the word checker | MIT |
| Transformers.js, Whisper tiny | Apache-2.0 |
| Mediabunny | MPL-2.0 |
| Orbitron, Exo 2, Share Tech Mono fonts | OFL |

Licence texts are in `source/licenses`. Source for the GPL part: [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm).

JoziSec Voiceover itself is GPL-3.0, see `LICENSE`.
