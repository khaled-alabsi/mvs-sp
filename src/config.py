"""The settings of the service provider: where the models are, how the voices speak, and how long an unused model stays loaded.

They are read from `settings/playbook.default.json` (shared, kept in git), with this machine's own
`settings/playbook.local.json` on top of it key by key, and the environment (`PB_MODEL_SERVER__IDLE_MINUTES=5`).
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from pydantic_settings import BaseSettings, SettingsConfigDict

PLAYBOOK_ROOT = Path(__file__).resolve().parent.parent        # `src/config.py` -> `src/` -> the repository
SETTINGS_DIR = PLAYBOOK_ROOT / "settings"                     # the default settings, this machine's own, and the image models
# `MVS_LOCAL_SETTINGS_FILE` names another file in its place: the test runner names one that does not exist, so a
# machine's own settings (its voices, its folders) never change what the tests expect
LOCAL_CONFIG_FILE = Path(os.environ.get("MVS_LOCAL_SETTINGS_FILE") or SETTINGS_DIR / "playbook.local.json")
DEFAULT_CONFIG_FILE = SETTINGS_DIR / "playbook.default.json"  # read first, so a machine without its local file runs on it


class _Overlayable(BaseModel):
    """Base for anything a settings file can set: its keys are camelCase, and an unknown or misspelled key is an error."""

    # A key the program does not know is refused: a setting dropped without a word lets the server run on values nobody chose.
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class PresenterSettings(_Overlayable):
    """The programs that make a face speak (`POST /v1/videos` with `flashhead` or Vidu S3 Avatar), on this machine."""

    # FlashHead with its weights; without it the server makes no clip and says so. On a Mac it is the Apple-GPU port (its
    # `models/avatar`, about 8 GB); on a computer with an NVIDIA card it is the upstream SoulX-FlashHead folder (its
    # `models/SoulX-FlashHead-1_3B`)
    flashhead_dir: str = ""
    # the Python of the upstream folder's own environment, which holds FlashHead's CUDA packages: the NVIDIA FlashHead
    # runs in it, never in the server's own environment
    flashhead_python: str = ""
    # Wan2GP's folder (its `wgp.py`), which runs Vidu S3 Avatar, and the Python of its own environment, which holds its
    # CUDA packages; the server's models folder holds Vidu's weights
    wan2gp_dir: str = ""
    wan2gp_python: str = ""


class ChatterboxDeliverySettings(_Overlayable):
    """How Chatterbox speaks one mood: `exaggeration` (higher is livelier) and `cfg_weight` (lower follows the voice's
    own pace)."""

    exaggeration: float
    cfg_weight: float


class MingSettings(_Overlayable):
    """Where Ming-3.0-tts is installed on this machine, and the voices it designs from a written description."""

    # Ming runs in its own environment, so its pinned packages never meet the server's; both are this machine's
    # paths and belong in playbook.local.json
    python: str = ""                                          # the Python of Ming's environment
    repository_dir: str = ""                                  # Ming's repository, which holds `infer.py`
    # a Hugging Face model id, or the folder it was downloaded to (relative to the repository or absolute)
    model: str = "inclusionAI/Ming-3.0-tts-0.5b"
    # voice name -> the description Ming designs it from; Ming follows a Chinese description more closely
    voices: dict[str, str] = Field(default_factory=dict)


class NanoSettings(_Overlayable):
    """Where MOSS-TTS Nano is on this machine, for `mvs-sp serve-nano`; every path belongs in playbook.local.json."""

    python: str = ""                                          # the Python of an environment that holds torch and transformers
    code_dir: str = ""                                        # Nano's repository, which holds `infer.py`
    model_dir: str = ""                                       # the folder of the model (a short path on Windows, whose paths are limited)
    tokenizer_dir: str = ""                                   # the folder of its audio tokenizer
    voice_recording: str = ""                                 # the WAV of the voice it copies: a person's voice, never in git


class HiggsSettings(_Overlayable):
    """Where Higgs TTS 3 is on this machine; every path belongs in playbook.local.json. `mvs-sp serve-higgs` runs the whole model on
    an NVIDIA card or a Mac's chip; with `server_program` set, the model server speaks its 8-bit build on the processor itself."""

    python: str = ""                                          # the Python of an environment that holds torch and transformers
    models_dir: str = ""                                      # the Hugging Face folder that holds the model's files
    voice_dir: str = ""                                       # `<voice>.wav` and `<voice>.txt` (its transcript) of each voice
    device: str = "cuda"                                      # the chip `serve-higgs` runs on: `cuda` (an NVIDIA card) or `mps` (a Mac's)
    # audio.cpp's `audiocpp_server` (its portable build runs on every x86 processor); empty: this server starts no Higgs itself
    server_program: str = ""


class PocketEnglishSettings(_Overlayable):
    """Kyutai's English Pocket TTS: the recording its voice `pocket-copy` copies."""

    # the path of a WAV recording of the voice to copy; it is a person's voice, so it belongs in playbook.local.json and
    # never in a file the repository publishes. `MVS_POCKET_CLONE_WAV` in the server's environment sets it too. Copying
    # needs the model's cloning weights, which Hugging Face hands only to a token that accepted the terms of
    # kyutai/pocket-tts
    clone_recording: str = ""
    # how much faster the copied voice is spoken, the pitch kept (FFmpeg's atempo): the owner heard his own voice at 1.0, asked
    # for "a bit faster" (1.15) and then for "a bit more faster", so 1.25. The voice `pocket-copy@1.0` speaks it unchanged
    clone_speed: float = 1.25


class Zonos3SteerSettings(BaseModel):
    """How ZONOS3-Mini's emotion numbers are released over one line, Zyphra's "steer then hold": they run at full strength for
    `onset_seconds` of speech, fall in a straight line to `hold` times their strength over `ramp_seconds`, and stay there. A
    number left out is Zyphra's own default for it (onset 4 s, ramp 1 s, hold 0.35)."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid", frozen=True)

    hold: float | None = Field(default=None, ge=0, le=1)                   # the share of the emotion that stays; 1 is no release
    onset_seconds: float | None = Field(default=None, ge=0, le=600)        # seconds of speech at full strength
    ramp_seconds: float | None = Field(default=None, ge=0, le=600)         # seconds the fall to `hold` takes; 0 is a step


class Zonos3Settings(_Overlayable):
    """Zyphra's ZONOS3-Mini (Apache-2.0): a server of its own, started by this one as a child process the first time a line is
    spoken with it (Zyphra's MLX server on a Mac with Apple silicon, `model_server/zonos3_cuda_server.py` on a computer with
    an NVIDIA card, Zyphra's processor server on any other): where its files are, how a voice is copied from a sound, and the
    emotion numbers each mood is asked for with."""

    # the folder of the model's GGUF files (`backbone-ptq`, `zac-keep2`, `spk-encoder`, `steer`) that the Mac's server reads;
    # empty: `assets/downloaded/models/zonos3-mini/gguf`, where the first line spoken fetches them (1.2 GB) from `repository`
    model_dir: str = ""
    # an NVIDIA card's server reads the model's PyTorch files (10.3 GB) from a Hugging Face cache folder (its `HF_HOME`);
    # empty: `assets/downloaded/models/zonos3-mini/hf`, where the first line spoken fetches them from `repository`
    cuda_model_dir: str = ""
    # the Python that holds ZONOS3's packages for an NVIDIA card (`scripts/setup_zonos3_cuda.py` makes one); empty: the one
    # that script makes in `assets/downloaded/models/zonos3-mini/venv`
    cuda_python: str = ""
    # Zyphra's server for a computer with neither chip, `zonos3-server`, built from `servers/ggml` of its source code: it runs on
    # the processor with the Mac's GGUF files; empty: such a computer does not speak with ZONOS3-Mini
    server_program: str = ""
    # Zyphra's server code and its 27 stock voices, a GitHub archive of one commit unpacked here; empty:
    # `assets/downloaded/models/zonos3-mini/src`
    source_dir: str = ""
    repository: str = "Zyphra/ZONOS3-Mini"                   # the Hugging Face repository the GGUF files come from
    source_url: str = ("https://github.com/Zyphra/ZONOS3-Mini/archive/"
                       "aaa1a9887046592759f950d60931141ff759a5ed.tar.gz")
    # how a voice is copied from a sound: `embedding` reads its speaker (the 45 MB `spk-encoder` file the model's own files
    # hold), `reference` lets the model continue the sound itself and copies it more closely, but needs two more files
    # (`zac-encoder` 4.0 GB and `ssl-teacher` 1.5 GB) that the first copy fetches
    clone_mode: Literal["embedding", "reference"] = "embedding"
    # the emotion numbers per mood, each a Zyphra control name and its dose (`{"emotions.sad": 5}`); a mood missing here is
    # refused by name. `neutral` has none
    moods: dict[str, dict[str, float]] = Field(default_factory=dict)
    # how the emotion numbers are released over a line (Zyphra's "steer then hold"): full strength for `onsetSeconds`, a ramp of
    # `rampSeconds` down to `hold` times the numbers, then that. A strong mood pushed at full strength over a whole line climbs
    # in pitch and loudness towards shouting. A voice personality's `zonos3Steer` and a request's own replace it; empty:
    # nothing is sent, and the model speaks the numbers at full strength all through the line
    steer: Zonos3SteerSettings | None = None


class NarrationSettings(_Overlayable):
    """How the voices speak: their moods, and where the ones with a program of their own are."""

    # Chatterbox's delivery per mood, set in playbook.default.json: one dial moved a little per mood put surprised and
    # angry both at 0.95, and the owner heard the moods as one; a mood missing here is refused by name
    chatterbox_moods: dict[str, ChatterboxDeliverySettings] = Field(default_factory=dict)
    ming: MingSettings = Field(default_factory=MingSettings)
    nano: NanoSettings = Field(default_factory=NanoSettings)
    higgs: HiggsSettings = Field(default_factory=HiggsSettings)
    pocket_english: PocketEnglishSettings = Field(default_factory=PocketEnglishSettings)
    zonos3: Zonos3Settings = Field(default_factory=Zonos3Settings)
    # the folder the sounds a person uploaded to copy a voice from are saved in; empty: `voices/` of this repository, which
    # git ignores. A saved sound is a person's voice
    saved_voices_dir: str = ""


class ImageSettings(_Overlayable):
    """Which image models of `image-models.json` this machine draws with."""

    # the names of the models this machine may use, in `image-models.json`; empty: every listed model it holds
    models: list[str] = Field(default_factory=list)
    # stable-diffusion.cpp's `sd-cli`, for a computer with no graphics chip to draw on: a model that lists `processorFiles` draws with it
    # on the processor; empty: such a model draws on the graphics chip
    processor_program: str = ""


class MusicProgramSettings(_Overlayable):
    """Where the program of one music model has its code and its own Python environment on this machine."""

    # a music model runs in its own environment, so its pinned packages never meet the server's; both are this machine's
    # paths and belong in playbook.local.json. The weights are not here: `mvs-sp setup-model-server` installs them into the
    # models folder, and a piece of music is made from those.
    directory: str = ""                                       # the program's folder, which holds its code and its `.venv`
    python: str = ""                                          # the Python of its environment; empty: `<directory>/.venv/bin/python`


class AceMusicSettings(MusicProgramSettings):
    """Where ACE Music V1 Flash's program and its files are, and which graphics card it uses."""

    # the folder that holds `lm-int4`, `dit` and `decoder` where the `acemusic` program downloaded them itself; empty: the models folder
    models_dir: str = ""
    card: str = ""                                            # the NVIDIA card's number, as nvidia-smi counts; empty: the program picks one
    # a song starts only while that card has this much memory free; 0: started unchecked. ACE Music holds 11.9 GB of a 12 GB card
    needed_free_mib: int = Field(default=0, ge=0)


class MusicSettings(_Overlayable):
    """The programs of the music models `POST /v1/audio/music` takes in its `model`."""

    ace_step: MusicProgramSettings = Field(default_factory=MusicProgramSettings)        # ACE-Step 1.5
    magenta_rt: MusicProgramSettings = Field(default_factory=MusicProgramSettings)      # Magenta RealTime 2 (`magenta-rt[mlx]`)
    heartmula: MusicProgramSettings = Field(default_factory=MusicProgramSettings)       # heartlib, which runs HeartMuLa
    stable_audio: MusicProgramSettings = Field(default_factory=MusicProgramSettings)    # `stable_audio_3`
    # ACE Music V1 Flash: the folder that holds the `acemusic` program (`~/.local/bin` after its one-line install), which
    # keeps its own Python environment, so `python` is not used
    ace_music: AceMusicSettings = Field(default_factory=AceMusicSettings)


class VideoModelSettings(_Overlayable):
    """Where the program of the video models (`POST /v1/videos` with a video model's name) is on this machine."""

    # Wan2GP's folder (its `wgp.py`) and the Python of its own environment, which holds its CUDA packages; set in
    # playbook.local.json. A shot is made by `wgp.py --process <settings> --output-dir <folder>`, with the weights of the
    # models folder (or the model path a request names).
    # their keys are written `wan2gpDir` and `wan2gpPython` (the generated camel case would write `wan2GpDir`)
    wan2gp_dir: str = Field(default="", alias="wan2gpDir")
    wan2gp_python: str = Field(default="", alias="wan2gpPython")


class SongVideoSettings(_Overlayable):
    """Which graphics card draws a song's video (`POST /v1/videos` with `song-visualizer`)."""

    # a part of the card's name, such as `RTX 3060`, on a Windows computer with more than one; empty: the browser picks one
    card: str = ""


class VoiceSplitSettings(_Overlayable):
    """Where the voice split (`POST /v1/audio/separations`, Demucs) runs on this machine."""

    # the Python of an environment that holds `demucs`; its weights come from the models folder, never from the network
    python: str = ""


class ModelServerSettings(_Overlayable):
    """How long `mvs-sp serve-models` keeps an unused model in memory before it frees it."""

    idle_minutes: float = Field(default=30, ge=0)                       # every model's idle time; 0: never freed
    # a model's own idle time by its id (`"zimage": 10`), which replaces `idle_minutes` for that model; 0: never freed
    idle_minutes_by_model: dict[str, float] = Field(default_factory=dict)


class Settings(BaseSettings):
    """Every setting of the service provider; an unknown key is an error at the top of a file too."""

    model_config = SettingsConfigDict(env_prefix="PB_", env_nested_delimiter="__",
                                      alias_generator=to_camel, populate_by_name=True,
                                      extra="forbid")

    narration: NarrationSettings = Field(default_factory=NarrationSettings)
    presenter: PresenterSettings = Field(default_factory=PresenterSettings)
    image: ImageSettings = Field(default_factory=ImageSettings)
    music: MusicSettings = Field(default_factory=MusicSettings)
    model_server: ModelServerSettings = Field(default_factory=ModelServerSettings)
    video_models: VideoModelSettings = Field(default_factory=VideoModelSettings)
    song_video: SongVideoSettings = Field(default_factory=SongVideoSettings)
    voice_split: VoiceSplitSettings = Field(default_factory=VoiceSplitSettings)
    # the folder every downloaded model lives in, on this machine: set in playbook.local.json (not in git), so
    # `mvs-sp serve-models` needs no MVS_MODELS_DIR; empty for the repository's own assets/downloaded/models
    models_dir: str = ""
    # more models folders on this machine, searched after `models_dir` for a model already downloaded (the Hugging Face
    # models, in each folder's `huggingface` folder); downloads go to `models_dir` only. Set in playbook.local.json.
    extra_models_dirs: list[str] = Field(default_factory=list)


def drop_notes(entries: dict) -> dict:
    """Give me `entries` without its `_`-prefixed keys, at every depth: a note belongs beside the settings it explains."""

    return {key: (drop_notes(value) if isinstance(value, dict) else value)
            for key, value in entries.items() if not key.startswith("_")}


def read_settings_file(path: Path) -> dict:
    """Give me one settings file's settings, or {}. A missing file adds nothing; a malformed one warns and is ignored."""

    if not path.is_file():
        return {}
    try:
        # utf-8-sig reads a file Windows PowerShell saved with a byte-order mark as well as a plain one.
        data = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"warning: ignoring {path.name}: {exc}", file=sys.stderr)

        return {}
    if not isinstance(data, dict):
        return {}

    # `_`-prefixed keys are a person's own notes (`_comment`), not settings, and an unknown key is refused
    return drop_notes(data)


def merge_settings(base: dict,
                   overlay: dict) -> dict:
    """Give me `overlay`'s values over `base`'s, key by key at every depth."""

    merged = dict(base)
    for key, value in overlay.items():
        merged[key] = (merge_settings(merged[key], value) if isinstance(value, dict) and isinstance(merged.get(key), dict)
                       else value)

    return merged


def read_settings_files(default_file: Path,
                        local_file: Path) -> dict:
    """Give me the settings `default_file` holds with `local_file`'s on top, key by key. A file missing or unreadable adds
    nothing."""

    return merge_settings(read_settings_file(default_file), read_settings_file(local_file))


settings = Settings(**read_settings_files(default_file=DEFAULT_CONFIG_FILE, local_file=LOCAL_CONFIG_FILE))

# Every model the program downloads through Hugging Face (the Turkish voice, Chatterbox) lives in the repository's own
# folder, ignored by git, never in the user's Hugging Face cache: the owner cleared that cache to free the disk, and
# both voices were gone. `modelsDir` in playbook.local.json points it elsewhere on this machine, and `MVS_MODELS_DIR`
# overrides that for one run; `mvs-sp setup-model-server` fills it on a new machine. Set before any library reads it:
# huggingface_hub reads the variable when it is first imported.
MODELS_DIR = Path(os.environ.get("MVS_MODELS_DIR") or settings.models_dir
                  or PLAYBOOK_ROOT / "assets" / "downloaded" / "models").expanduser()
os.environ.setdefault("HF_HUB_CACHE", str(MODELS_DIR / "huggingface"))

# More folders that hold downloaded models on this machine, from `extraModelsDirs` in playbook.local.json: a model that
# is not in MODELS_DIR is looked for in each of these, in this order (`services/models_folder_service.py`). A download
# always goes to MODELS_DIR, never to one of these. A folder repeated, or equal to MODELS_DIR, counts once.
extra_models_dir_candidate_list = [Path(entry).expanduser() for entry in settings.extra_models_dirs]
EXTRA_MODELS_DIRS = tuple(folder for index, folder in enumerate(extra_models_dir_candidate_list)
                          if folder != MODELS_DIR and folder not in extra_models_dir_candidate_list[:index])
