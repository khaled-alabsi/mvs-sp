"""What one piece of music is asked to be, and what a music model made of it."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class MusicRequest:
    model: str
    description: str                                          # style, instruments, mood, voice and speed, in words
    seconds: float
    lyrics: str = ""                                          # the words with their section tags; empty: music with no words
    seed: int | None = None                                   # None: the model's own start number
    has_score: bool = False                                   # True: the model writes the song's score (ABC) too


@dataclass(frozen=True)
class MadeMusicResult:
    samples: np.ndarray                                       # of shape (count, channels)
    sample_rate: int
    score: str = ""                                           # the song's score as ABC text; empty when none was asked for
