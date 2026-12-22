"""What one video of Song Visualizer is asked to be: the song, the effect and the picture's size."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class SongVideoRequest:
    effect: str                                               # the scene that moves with the song
    width: int
    height: int
    seed: int                                                 # the same seed gives the same video
    smear: int                                                # moments each frame is drawn from: more smear fast things as a film does
    song_path: Path | None = None                             # set once the song is written into the job's folder
