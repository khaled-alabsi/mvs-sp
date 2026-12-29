"""Read how much memory of an NVIDIA graphics card is free, so a model that fills the card is not started beside other work:
Windows moves what does not fit into main memory, and the model then runs many times slower without saying so."""

from __future__ import annotations

import subprocess

from models.server_model_errors import GraphicsCardNotReadError

READ_TIMEOUT_S = 30                                           # nvidia-smi answers within a second or two


def _run_nvidia_smi(command: list[str]) -> str:
    return subprocess.run(command, capture_output=True, text=True, timeout=READ_TIMEOUT_S, check=True).stdout


def read_free_memory_mib(card: str) -> int:
    """Give me the free memory of the card number `card`, in MiB; GraphicsCardNotReadError when nvidia-smi does not say."""

    command = ["nvidia-smi", f"--id={card}", "--query-gpu=memory.free", "--format=csv,noheader,nounits"]
    try:
        return int(_run_nvidia_smi(command=command).strip())
    except (OSError, subprocess.SubprocessError, ValueError) as unread:
        raise GraphicsCardNotReadError(f"nvidia-smi did not say how much memory card {card} has free: {unread}") from unread
