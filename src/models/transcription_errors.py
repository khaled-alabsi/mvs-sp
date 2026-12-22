"""Why a recording was not written down as text."""

from __future__ import annotations


class TranscriptionRefusedError(ValueError):
    """The recording cannot be written down as sent (empty, too long, no sound in it, or not a sound at all); the message
    says what to do about it."""
