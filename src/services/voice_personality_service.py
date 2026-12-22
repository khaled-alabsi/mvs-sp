"""Voice personalities: the files of `assets/voice-personalities/` that say who a speaker is, which mood each kind of line gets,
and how each voice engine speaks every mood. A request names one by its file's name (`iri`); the voice then speaks each mood with
that personality's numbers instead of the default table of `playbook.default.json`. `custom` is no personality: the default
table speaks the moods."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import config
from config import Zonos3SteerSettings
from models.voice_personality import VoicePersonalitySpec
from models.voice_personality_errors import VoicePersonalityUnknown

PERSONALITY_DIR = config.PLAYBOOK_ROOT / "assets" / "voice-personalities"
CUSTOM_PERSONALITY = "custom"                                 # the menu's choice for "I write the mood tags myself"

__all__ = ["CUSTOM_PERSONALITY", "VoicePersonalityUnknown", "list_personality_ids", "load_personality", "list_personalities",
           "find_chatterbox_moods", "find_zonos3_moods", "find_zonos3_steer"]


@lru_cache(maxsize=None)
def _read_personality_file(path: Path) -> VoicePersonalitySpec:
    return VoicePersonalitySpec.model_validate(json.loads(path.read_text(encoding="utf-8")))


def _find_personality_files() -> list[Path]:
    return sorted(PERSONALITY_DIR.glob("*.json"))


def list_personalities() -> list[VoicePersonalitySpec]:
    """Give me every personality in the folder, in the order its menu shows them."""

    personality_list = [_read_personality_file(path) for path in _find_personality_files()]

    return sorted(personality_list, key=lambda personality: personality.place)


def list_personality_ids() -> list[str]:
    """Give me the names of the personalities, in the order its menu shows them."""

    return [personality.id for personality in list_personalities()]


def load_personality(name: str) -> VoicePersonalitySpec:
    """Give me the personality named `name`; one that is not in the folder is refused by name, with the ones there are."""

    path = PERSONALITY_DIR / f"{name}.json"
    if not path.is_file():
        raise VoicePersonalityUnknown(f"there is no voice personality {name!r}: the ones there are are "
                                      f"{', '.join(list_personality_ids())}")

    return _read_personality_file(path)


def _find_active_personality(name: str) -> VoicePersonalitySpec | None:
    """Give me the personality `name` names, or None for no personality or for `custom`."""

    if not name or name == CUSTOM_PERSONALITY:
        return None

    return load_personality(name=name)


def find_chatterbox_moods(personality: str) -> dict[str, config.ChatterboxDeliverySettings]:
    """Give me how Chatterbox speaks each mood: the default table, with the moods the personality sets spoken its way."""

    moods = dict(config.settings.narration.chatterbox_moods)
    active = _find_active_personality(name=personality)
    if active is not None:
        moods.update({mood: config.ChatterboxDeliverySettings(exaggeration=delivery.exaggeration, cfg_weight=delivery.cfg_weight)
                      for mood, delivery in active.chatterbox.items()})

    return moods


def find_zonos3_moods(personality: str) -> dict[str, dict[str, float]]:
    """Give me the emotion numbers ZONOS3-Mini is given for each mood: the default table, with the moods the personality sets
    given its own numbers."""

    moods = dict(config.settings.narration.zonos3.moods)
    active = _find_active_personality(name=personality)
    if active is not None:
        moods.update(active.zonos3)

    return moods


def find_zonos3_steer(personality: str) -> Zonos3SteerSettings | None:
    """Give me how ZONOS3-Mini's emotion numbers are released over a line: the personality's own `zonos3Steer`, else
    `narration.zonos3.steer`, else None (no release: the numbers keep full strength all through the line)."""

    active = _find_active_personality(name=personality)
    if active is not None and active.zonos3_steer is not None:
        return active.zonos3_steer

    return config.settings.narration.zonos3.steer
