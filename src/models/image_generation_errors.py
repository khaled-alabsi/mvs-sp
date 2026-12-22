"""Why a picture the program was asked to make could not be made."""

from __future__ import annotations


class PictureNotMadeError(RuntimeError):
    """No picture could be made: `detail` says why, `fix` what the scene designer can do instead."""

    def __init__(self,
                 detail: str,
                 fix: str) -> None:
        super().__init__(detail)
        self.detail = detail
        self.fix = fix
