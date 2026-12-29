"""What one video of Song Visualizer is asked to be: the song, the effects, the part of the song, the picture's size and its look."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class SongVideoLook:
    """How the drawn pictures are coloured; each default changes nothing."""

    hue: float = 0                                            # degrees every colour is turned by, round the colour circle
    saturation: float = 1
    contrast: float = 1
    brightness: float = 0
    grain: int = 0                                            # how strong the film grain is


@dataclass(frozen=True)
class SongVideoRequest:
    effect_list: tuple[str, ...]                              # the scenes that move with the song; several take turns at its parts
    width: int
    height: int
    seed: int                                                 # the same seed gives the same video
    smear: int                                                # moments each frame is drawn from: more smear fast things as a film does
    part_seconds: float | None = None                         # how long the part to draw is; None: the whole song
    part_start: float | None = None                           # where that part begins; None: the loudest part of this length
    tempo: float | None = None                                # the beats a minute in the song's score; None: only heard
    look: SongVideoLook = SongVideoLook()
    song_path: Path | None = None                             # set once the song is written into the job's folder
