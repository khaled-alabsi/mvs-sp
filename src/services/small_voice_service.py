"""The files of the two small voices that run on the processor, Kokoro (English) and Piper (German and Turkish): where they are in the
models folder, where the setup downloads them from, and why a voice cannot speak while its files are missing."""

from __future__ import annotations

import config
from models.server_model_spec import ServerModelSpec
from services import speech_engine_facts

KOKORO_RELEASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"  # MIT code, Apache-2.0 weights
PIPER_VOICES = "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0"
PIPER_VOICE_DICT = {"de_DE-thorsten-medium": "de/de_DE/thorsten/medium",     # each voice's folder there; voice data CC0
                    "de_DE-kerstin-low": "de/de_DE/kerstin/low",
                    "tr_TR-fahrettin-medium": "tr/tr_TR/fahrettin/medium"}
KOKORO_MODEL = config.MODELS_DIR / "kokoro" / "kokoro-v1.0.int8.onnx"
KOKORO_VOICES = config.MODELS_DIR / "kokoro" / "voices-v1.0.bin"               # Kokoro's voice table
PIPER_DIR = config.MODELS_DIR / "piper"                                        # `<voice>.onnx` with `<voice>.onnx.json`
SETUP_COMMAND = "mvs-sp setup-model-server"


def _build_setup_model(name: str,
                       helper_file_list: tuple[tuple[str, str], ...]) -> ServerModelSpec:
    """Give me the voice engine `name` as a model the setup installs from files outside the Hugging Face cache."""

    facts = speech_engine_facts.ENGINE_FACT_DICT[name]

    return ServerModelSpec(kind=facts["kind"], name=name, repository="", file_patterns=(), does=facts["does"],
                           helper_file_list=helper_file_list, full_name=facts["full_name"], maker=facts["maker"],
                           licence=facts["licence"])


KOKORO_SETUP_MODEL = _build_setup_model(
    name="kokoro",
    helper_file_list=tuple((f"{KOKORO_RELEASE}/{path.name}", f"kokoro/{path.name}") for path in (KOKORO_MODEL, KOKORO_VOICES)))
PIPER_SETUP_MODEL = _build_setup_model(
    name="piper",
    helper_file_list=tuple((f"{PIPER_VOICES}/{folder}/{voice}{suffix}", f"piper/{voice}{suffix}")
                           for voice, folder in PIPER_VOICE_DICT.items() for suffix in (".onnx", ".onnx.json")))
SETUP_MODEL_LIST = [KOKORO_SETUP_MODEL, PIPER_SETUP_MODEL]


def find_unavailable_reason(model_id: str) -> str | None:
    """Give me, in plain words, why Kokoro or Piper cannot speak on this computer, or None when it can: Kokoro needs both its files,
    Piper at least one voice."""

    if model_id == KOKORO_SETUP_MODEL.name:
        is_installed = all((config.MODELS_DIR / path).is_file() for _, path in KOKORO_SETUP_MODEL.helper_file_list)
    else:
        is_installed = any(PIPER_DIR.glob("*.onnx"))

    return None if is_installed else f"not installed: run `{SETUP_COMMAND} --models {model_id}` on the machine that runs the server"
