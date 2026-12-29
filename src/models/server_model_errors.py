"""What goes wrong when `mvs-sp setup-model-server` installs a model of the model server, or when a model the server runs
in a process of its own gives nothing usable."""

from __future__ import annotations


class ModelInstallFailedError(RuntimeError):
    """A model's files could not be downloaded: no connection, a repository that refused, or a full disk."""


class MusicNotMadeError(RuntimeError):
    """ACE-Step gave no music: its folder is not named in the settings, its program ended with an error or ran out of time,
    or it wrote no sound. The model server answers it HTTP 500 with this message."""


class GraphicsCardBusyError(RuntimeError):
    """The graphics card a model needs is in use by other work. The model server answers it HTTP 503 `card_busy`."""


class GraphicsCardNotReadError(RuntimeError):
    """nvidia-smi gave no free memory for the card the settings name: the wrong number, or no NVIDIA driver."""


class SvgNotMadeError(RuntimeError):
    """Unlimited SVG gave no drawing: its script ended without writing one, ran out of time, or wrote a drawing cut off
    before its end. The model server answers it HTTP 500 with this message."""
