# mvs-sp

The service provider of Media Vibe Studio: a server that offers this computer's models to other programs over HTTP: voices, new music, pictures, cut-outs, photo enlarging,
transcription, a talking presenter, short video shots, and a video that moves with a song. A program asks one address and names the model it wants. The requests follow
OpenAI's shapes.

[Media Vibe Studio](https://github.com/khaled-alabsi/media-vibe-studio) runs no model itself: it asks this server for every voice, picture
and clip, by the address in its settings.

## Install it

It needs Python 3.12 or later.

```bash
python3 -m venv .venv
.venv/bin/pip install -e .
```

This is enough to start the server and to draw videos for songs. The AI models need more packages, about 3.3 GB. On a Mac
they need macOS 14 or later:

```bash
.venv/bin/pip install -e ".[models]"
.venv/bin/pip install --no-deps -r requirements/requirements-host-no-deps.txt
```

## Start it

```bash
.venv/bin/mvs-sp serve-models --port 8791
```

`GET /v1/models` lists every model with what it does, whether it is installed, and why it cannot run here when it cannot.

## Make a video for a song

Song Visualizer draws a video that moves with a song: the drums, the beats and the loud parts drive what happens. It uses no AI model. It
needs Node.js, FFmpeg and its two packages:

```bash
npm ci
npx playwright install chromium
```

Send the song and an effect, wait for the job, then fetch the video. The server keeps it for a day, or until you send
`DELETE /v1/videos/<id>`. After a restart it is gone.

```bash
curl http://127.0.0.1:8791/v1/videos -F model=song-visualizer -F effect=reactor -F size=1080x1920 -F audio=@song.flac
curl "http://127.0.0.1:8791/v1/videos/<id>?wait=1"
curl -o video.mp4 http://127.0.0.1:8791/v1/videos/<id>/content
```

| Field | What it takes |
| --- | --- |
| `audio` | the song, as a file |
| `effect` | `ship`, `reactor`, `city`, `tunnel`, `marbles`, `speakers`, `robot`, `fighter`, `marblerun`, `kraken`, `hero`, `blacksun`, `crown`, `colossus`, `graveyard`, `twins`, `scream`, `forge`, `thorns`, `abyss`, `swarm`, `bull`, `maw`, `drums`, `wings`, `burnout`, `serpent`, `lighthouse`, `elevator`, `orbit`, `doodle`, `thunder`, `locomotive`, `fractal`, `silk`, `pinball`, `oneroom`, `embergarden`, `saltecho`, `mirrorheart`, `scrapyard`, `burningmap`, `mountains`, `downhill`, `boots`, `runtown`, `silentfilm`, `concrete`, `neonwire`, `beetle`, `lipstick`, `glassfish`, `feast`, `glassjaw`, `chess`, `waterstairs`, `magiceye`, `wallpaper`, `tops`, `mirrormoon`, `honey`, `twoskies`, `masks`, `firehare`, `sheep`, `tornado`, `bell`, `houseparty`, `streetlamps`, `oldshoes`, `ram`, `campervan`, `graffiti`, `dawn`, `sunspheres`, `kaleidohall`, `boxbeast`, `icefern`, `velvetrose` or `juliastar` |
| `effect`, several | with commas between them, `ferroskin,geodes`: they take turns at the parts of the song, each change with a short white flash |
| `size` | `1920x1080` (the default) or `1080x1920`, and `960x540` or `540x960` for a quick look; a tall video ends at 179.5 s, since YouTube takes a Short only under 180 s |
| `smear` | 1 (the default) to 8: how many moments each frame is drawn from, so fast things are smeared as in a film; 4 takes four times as long |
| `seed` | a whole number; the same number gives the same video. With `fighter` it also decides which loud parts show the bombs and which the monster |
| `seconds` | draws only a part of the song, this many seconds long; without it the whole song is drawn |
| `start` | the second where that part begins; without it the loudest part is drawn |
| `tempo` | the beats a minute in the song's score, 40 to 300; it helps with fast songs, whose half beats can sound like the beat |
| `hue`, `saturation`, `contrast`, `brightness`, `grain` | the look: colours turned by -180 to 180 degrees, 0 to 3 (1 changes nothing), 0.5 to 2 (1), -0.5 to 0.5 (0), 0 to 40 (0) |

`GET /v1/models/song-visualizer` lists the effects. Its `effect_facts` says for each effect that was checked whether it fits any song and whether another
`seed` changes it. An effect with no entry has not been checked yet: it may be made for one song.

On a Windows computer with two graphics cards, `songVideo.card` in `settings/playbook.local.json` names the one that draws, such as `RTX 3060`.

A new effect is one file in `song_visualizer/scenes/`, named in `visualizer_page.html` and in `src/services/song_visualizer_service.py`.

## Make a song

`POST /v1/audio/music` with the model `ace-music-v1-flash` sings the words you send. With `background` it answers at once with a job.

```bash
curl http://127.0.0.1:8791/v1/audio/music -H "Content-Type: application/json" -d '{"model": "ace-music-v1-flash", "input": "slow blues, a deep male voice", "lyrics": "[Verse]\nRain on the window", "seconds": 180, "seed": 7, "background": true}'
curl http://127.0.0.1:8791/v1/audio/music/<id>
curl -o song.wav http://127.0.0.1:8791/v1/audio/music/<id>/content
```

`/v1/audio/music/<id>/score` gives the score the model wrote, when the request says `"score": true`. A song stays for a day, or until you send
`DELETE /v1/audio/music/<id>`.

In `settings/playbook.local.json`, `music.aceMusic.directory` is the folder of the `acemusic` program, `modelsDir` the folder with its files when the program
downloaded them itself, and `card` the number of the NVIDIA card it uses. With `neededFreeMib` a song waits until that card has so much memory free.

## Install models

```bash
.venv/bin/mvs-sp setup-model-server
```

It lists the models with their download size and installs the ones you name. The server never downloads a model by itself: a request for a
missing model answers HTTP 503 and names this command.

On a Mac the server reads the free memory before it loads a model. When the model does not fit, the request answers HTTP 503 with
`not_enough_memory` and says how much is free and how much the model needs.

### The voice ZONOS3-Mini

ZONOS3-Mini fetches its files the first time a line is asked for, 1.2 GB on a Mac with Apple silicon. Set `narration.zonos3.modelDir` and
`narration.zonos3.sourceDir` in the settings to keep them on another disk. When it does not start, read `.cache/zonos3-server.log`.

On a computer with an NVIDIA card it needs an environment of its own, about 3 GB, which you make once with Python 3.12:

```bash
python scripts/setup_zonos3_cuda.py
```

The first line then fetches 10.3 GB into `narration.zonos3.cudaModelDir`. Point it to a Hugging Face cache that already holds the model and
nothing is downloaded.

- **Memory:** about 3.1 GB of the card, and no second large voice model fits beside it on a 4 GB card.
- **Speed on an RTX A2000:** about 48 s for the first line, then 0.66 to 0.9 s for each second of speech.

On a Linux computer with neither, ZONOS3-Mini runs on the processor. Build its server once (it needs a C++ compiler, cmake, ninja, Rust and git),
then name the two paths the script prints at its top in the settings:

```bash
scripts/build_zonos3_processor.sh ~/zonos3
```

It reads the same 1.2 GB of files as on a Mac. An AMD Ryzen 9 6900HX spoke 7.6 s of speech in 4.3 s, and took 11 s for the first line.

### The Arabic voice Higgs TTS 3 on a processor

A Linux computer with an x86 processor speaks the 8-bit build of Higgs TTS 3 without a graphics card.

1. Unpack the portable processor build of [audio.cpp 0.9.9](https://github.com/0xShug0/audio.cpp/releases/tag/v0.9.9), named
   `audio-v0.9.9-bin-ubuntu-x64-cpu-portable.tar.gz`. The build without "portable" in its name stops on many processors.
2. Put a recording of the voice, `arabic-thaddeus.wav`, and the words it says, `arabic-thaddeus.txt`, into a folder of your own. About
   5 seconds of speech are enough. Copy a person's voice only with their consent.
3. In `settings/playbook.local.json`, set `narration.higgs.serverProgram` to the path of `audiocpp_server` and `narration.higgs.voiceDir` to
   that folder.
4. Run `.venv/bin/mvs-sp setup-model-server --models higgs` to download the model, 5.1 GB.

The voice takes 6.9 GB of memory while it speaks, and the server frees its other models first. An AMD Ryzen 9 6900HX needs about 4.7 s for
each second of speech. When it does not start, read `.cache/higgs-server.log`. When a container limited to 9 GB answers a line with 500
or 502 after hours of other requests, the system stopped the voice for lack of memory, at 8.7 GB: restart the container and ask again. Its licence allows videos with a credit line and asks for a
commercial licence when you offer the voice as a service, as `GET /v1/models/higgs` says.

## Run it in a container

The image is for a Linux computer with an x86 processor and no NVIDIA card. It holds the program and the packages of seven models: ZONOS3-Mini,
Higgs TTS 3, Whisper small, Stable Audio 3 small-music, 4xNomos8kDAT, BEN3 and FLUX.2 klein. The models themselves come from a folder you mount:

```bash
docker run -d -p 127.0.0.1:8791:8791 -v ~/mvs-models:/models:ro ghcr.io/khaled-alabsi/mvs-sp:processor
```

| In the models folder | Holds |
| --- | --- |
| `zonos3-mini/gguf/` | ZONOS3-Mini's `backbone-ptq.gguf`, `zac-keep2.gguf`, `spk-encoder.gguf` and `steer.gguf` |
| `flux2-klein-4b-gguf/` | FLUX.2 klein's `flux-2-klein-4b-Q4_0.gguf` (from `leejet/FLUX.2-klein-4B-GGUF`), `Qwen3-4B-Q4_K_M.gguf` (from `unsloth/Qwen3-4B-GGUF`) and `flux2-vae.safetensors` (from `Comfy-Org/flux2-klein-4B`, in `split_files/vae/`), 5.3 GB from Hugging Face |
| `higgs-tts-3-gguf/` | Higgs TTS 3's `higgs-audio-v3-tts-4b-q8_0.gguf` (from `audio-cpp/audio.cpp-gguf`, in `Higgs-Audio-v3-TTS-4B-GGUF/`), 5.1 GB from Hugging Face |
| `higgs-voices/` | the recording Higgs copies, `arabic-thaddeus.wav`, and its words, `arabic-thaddeus.txt` |
| the rest | what `mvs-sp setup-model-server` puts into its models folder |

**Drawing takes minutes on a processor.** FLUX.2 klein draws there with stable-diffusion.cpp, at 512 pixels on the longer side at most, and the
picture is enlarged to the size you asked for. An AMD Ryzen 9 6900HX took 8 min 13 s for one picture of 512 x 512 from a reference picture, so
give a proxy before the server half an hour. Outside the container, name stable-diffusion.cpp's `sd-cli` in `image.processorProgram`.

Set `MVS_MODELS_DIR` to that folder to fill it with a copy of the program outside the container. The server has no password, so publish its
port only to computers you trust.

## Settings

`settings/playbook.default.json` holds the defaults. Put this computer's own values (its models folder, its programs) into
`settings/playbook.local.json`, which git ignores; `settings/playbook.local.example.json` shows the keys.

## The page to try it

`model-server-ui/` is a web page with one screen for each service. Its README says how to start it.

## Licence

AGPL-3.0, see `LICENSE` and `NOTICE`. Each model has its own licence, which `GET /v1/models` names.
