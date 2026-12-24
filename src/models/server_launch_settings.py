"""What starts a child server that speaks a model's lines: its command, its environment, its folder and how it shows that it is up."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class ServerLaunchSettings:
    command: list[str]                                        # the program and its arguments
    environment: dict[str, str]                               # the environment variables it starts with
    working_dir: Path                                         # the folder it starts in
    ready_line: str | None = None                             # the words of its output that say it is up
    health_path: str | None = None                            # its address that answers 200 once it is up, asked instead of the words
