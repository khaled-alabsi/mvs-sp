"""Speak a line with EMA Lightning (Apache-2.0, canberkkkkkk): a small Turkish voice that runs on the CPU, with one voice and no
moods."""

from __future__ import annotations

import importlib
from functools import lru_cache
from pathlib import Path

import numpy as np

from services import memory_release_service
from services import models_folder_service

MODEL_REPOSITORY = "canberkkkkkk/ema-lightning"              # the Hugging Face repository of the voice
ACOUSTIC_FILE = "ema.pt"
DECODER_FILE = "decoder.pt"
EMA_ENGINE = "ema"                                            # the engine name this voice is spoken under
EMA_VOICE = "lightning"                                       # the one voice the model has
SAMPLE_RATE = 48000                                           # what the model gives when no other rate is asked for
DEVICE = "cpu"                                                # it hung on a 4 GB NVIDIA card, and speaks fast enough without one
SEED = 0                                                      # the same line comes out the same, so the cache holds
HUB_CACHE_DIR: str | None = None                              # the one folder to look in; None is every models folder


class EmaUnavailable(RuntimeError):
    """EMA Lightning cannot speak on this machine: the message says why in plain words."""


def _find_model_folder() -> Path | None:
    """Give me the folder of the downloaded EMA Lightning model, or None when it is in no models folder. Nothing is
    downloaded."""

    try:
        importlib.import_module("huggingface_hub")            # a model package, which only the model server's computer has
    except ModuleNotFoundError:                               # a machine with no model packages holds no model
        return None
    not_found_error = importlib.import_module("huggingface_hub.errors").LocalEntryNotFoundError
    cache_dir_list = [Path(HUB_CACHE_DIR)] if HUB_CACHE_DIR else None
    try:
        model_folder = models_folder_service.find_snapshot_dir(repository=MODEL_REPOSITORY,
                                                               file_patterns=[ACOUSTIC_FILE, DECODER_FILE],
                                                               cache_dir_list=cache_dir_list)
    except not_found_error:                                   # the model is not downloaded
        return None
    if not all((model_folder / name).is_file() for name in (ACOUSTIC_FILE, DECODER_FILE)):
        return None

    return model_folder


def find_unavailable_reason() -> str | None:
    """Give me, in plain words, why EMA Lightning cannot speak on this machine, or None when it can."""

    if _find_model_folder() is None:
        return (f"EMA Lightning is not downloaded: its model {MODEL_REPOSITORY} is not in the models folder, and the server "
                f"never downloads a model when a line is asked for")
    try:
        importlib.import_module("ema_lightning")
    except ModuleNotFoundError:
        return "EMA Lightning's package ema-lightning is not installed: see requirements/requirements-host-no-deps.txt"

    return None


@lru_cache(maxsize=1)
def _load_ema():
    unavailable_reason = find_unavailable_reason()
    if unavailable_reason is not None:
        raise EmaUnavailable(unavailable_reason)
    model_folder = _find_model_folder()
    # `EMA()` asks Hugging Face for its files each time; its parts are loaded from the models folder here instead
    speaker_class = importlib.import_module("ema_lightning").EMA
    load_acoustic = importlib.import_module("ema_lightning.model").load_acoustic
    load_decoder = importlib.import_module("ema_lightning.decoder").load_decoder
    frontend_class = importlib.import_module("ema_lightning.frontend").Frontend
    acoustic_model = load_acoustic(path=str(model_folder / ACOUSTIC_FILE), device=DEVICE)
    decoder = load_decoder(path=str(model_folder / DECODER_FILE), device=DEVICE)
    frontend = frontend_class(vocab=acoustic_model.vocab)

    return speaker_class._from_parts(model=acoustic_model,
                                     decoder=decoder,
                                     frontend=frontend,
                                     device=DEVICE)


def is_ema_loaded() -> bool:
    """Is EMA Lightning in memory?"""

    return _load_ema.cache_info().currsize > 0


def load_ema() -> None:
    """Load EMA Lightning into memory now, so its next line starts at once."""

    _load_ema()


def release_ema() -> None:
    """Free the memory EMA Lightning holds."""

    _load_ema.cache_clear()
    memory_release_service.release_unused_memory()


def list_voice_names() -> list[str]:
    """Give me the one voice of EMA Lightning, none when it cannot speak on this machine."""

    return [EMA_VOICE] if find_unavailable_reason() is None else []


def speak_ema(text: str,
              speed: float) -> tuple[np.ndarray, int]:
    """Give me the line spoken by EMA Lightning at `speed` (1.0 is its own pace, 0.25 to 4)."""

    speaker = _load_ema()
    # `say` first measures how fast the machine is, which hung; `stream` starts to speak at once
    piece_list = list(speaker.stream(text, speed=speed, seed=SEED))
    if not piece_list:
        raise EmaUnavailable(f"EMA Lightning found nothing to speak in {text!r}")

    return np.concatenate(piece_list).astype(np.float32), SAMPLE_RATE
