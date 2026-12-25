# JoziSec Voiceover

Natural AI voices for your videos and words, running in your own browser. Free, no account, nothing you type, record or open is uploaded.

**Open it:** https://jozisec.github.io/voiceover/

## What it can do

**Text to speech**
- Type or paste your words, or open a Word, text or subtitle file. Download MP3 or WAV, or share it from your phone.
- Give each paragraph its own voice, for stories and podcasts: start it with the name, like `Savannah: Hello`.
- Pauses, five speeds, and on a phone you can listen while the rest is still being made.
- Changed one word? On a phone, only that part is made again.

**Narrate a video**
- Write the script with times, like `(5.4) Hello`, or open an `.srt` or `.vtt` subtitle file and the lines and times are filled in.
- Record your own voice for a line, add captions, and save. Hidden details such as location and phone model are taken out. Your original file is not changed.

**Clean up sound**
- Open a video or recording. The app takes out steady noise such as a fan, traffic, wind or hiss, and makes quiet and loud parts more even. The picture is copied as it is.
- Compare before and after while it plays, and choose Light, Medium, Strong or Volume only.
- It doesn't need the voices, only one download of 11 MB. Up to 20 minutes on a phone and 60 on a computer. It can't properly fix a strong echo, distorted sound or other people talking.

**In Text to speech and Narrate a video**
- **Background music:** 12 free tracks, or your own file. It gets quieter while the voice talks.
- **Fix how a word is said:** every voice has its own list, for names and places.

**On a computer**
- **15 Studio voices**, and tones such as happy, calm or whisper for a word, a sentence or everything.
- **Voice cloning.** Only clone your own voice, or the voice of someone who gave you permission. The app asks you to confirm this for every voice, but it can't check it.

**What can this app do?** on the first screen explains every feature step by step.

## Before you start

Get the voices first. The app can't speak without them. (Clean up sound works without them.)

- **Computer:** Studio voices, one download of 920 MB. Needs Chrome or Edge and a graphics card.
- **Phone:** 6 Light voices (Maverick, Savannah, Rupert, Imogen, Jeet, Ananya), about 57 MB. Smaller and simpler than the Studio voices, and made to sound like them.

After that it works without internet. Click **Install app** on the home page to open it like a normal app.

## What it connects to

Only this site, and the official model pages on Hugging Face to download the voices. The browser blocks everything else (see the Content-Security-Policy in `index.html`). The Studio voice files are pinned to one version and checked against SHA-256 fingerprints before use.

## Built with

| Part | Licence |
|---|---|
| ZONOS3-Mini voices and web engine (Zyphra), with our changes in `source/studio-engine.patch` | Apache-2.0 model, MIT engine |
| Phonon 31M engine for the Light voices (Gradium), unchanged | Apache-2.0 model, MIT or Apache-2.0 engine |
| The six Light voices, made by us to sound like the Studio voices, see `source/phone-voices` | Apache-2.0 |
| Lachlan, made by us from two voices of Kyutai's [voice donation project](https://huggingface.co/kyutai/tts-voices) | CC0 |
| 12 music tracks by Kevin MacLeod and Bryan Teoh, published as CC0 on FreePD.com (now closed). Shortened to two minutes and made equally loud, see `music/list.json` | CC0 |
| DeepFilterNet3 by Hendrik Schröter, the noise cleaner. Built by us for browsers, see `source/noise-cleaner` | MIT or Apache-2.0 |
| FFmpeg (ffmpeg.wasm core) | GPL |
| Mediabunny | MPL-2.0 |
| Orbitron, Exo 2, Share Tech Mono fonts | OFL |

Licence texts are in `source/licenses`. Source for the GPL part: [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm).

JoziSec Voiceover itself is GPL-3.0, see `LICENSE`.
