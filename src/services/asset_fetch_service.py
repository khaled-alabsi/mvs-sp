"""Download the files of a model the setup command installs, and say how large a file is before it is downloaded."""

from __future__ import annotations

import importlib
import ssl
import urllib.request
from pathlib import Path

import certifi

import config  # noqa: F401  (first: it points the Hugging Face cache at the repository's models folder)
from services import models_folder_service

DOWNLOAD_TIMEOUT_S = 600                                      # one piece of a file may take this long to come


def is_model_on_disk(repository: str,
                     file_patterns: tuple[str, ...]) -> bool:
    """Is every file of `repository` that `file_patterns` name already in a models folder (`modelsDir` or one of
    `extraModelsDirs`)? Nothing is downloaded."""

    return models_folder_service.is_snapshot_on_disk(repository=repository, file_patterns=file_patterns)


def fetch_model(repository: str,
                file_patterns: tuple[str, ...]) -> str:
    """Download the files of `repository` that `file_patterns` name into the models folder, and give me the folder
    they are in."""

    huggingface_hub = importlib.import_module("huggingface_hub")      # a model package: a voice-only machine has none

    return huggingface_hub.snapshot_download(repository, allow_patterns=list(file_patterns))


def fetch_file(address: str,
               path: Path) -> None:
    """Download the file at `address` to `path`, through a `.part` file, so a stopped download never looks finished."""

    # certifi's bundle, not the system's: a python.org Python on macOS ships with no certificates until a script is
    # run, and then refuses every HTTPS download as "unable to get local issuer certificate"
    context = ssl.create_default_context(cafile=certifi.where())
    part_path = path.with_name(path.name + ".part")
    path.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(address, timeout=DOWNLOAD_TIMEOUT_S, context=context) as response, \
            part_path.open("wb") as part_file:
        while chunk := response.read(1024 * 1024):
            part_file.write(chunk)
    part_path.replace(path)


def find_file_size_bytes(address: str) -> int | None:
    """Give me how many bytes the file at `address` holds, or None when the server cannot be reached or does not say."""

    context = ssl.create_default_context(cafile=certifi.where())      # see fetch_file: certifi's certificates
    request = urllib.request.Request(address, method="HEAD")
    try:
        with urllib.request.urlopen(request, timeout=DOWNLOAD_TIMEOUT_S, context=context) as response:
            length_text = response.headers.get("Content-Length")
    except OSError:                                                   # urllib's URLError is an OSError: offline
        return None

    return int(length_text) if length_text else None
