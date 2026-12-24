"""What the model server can do about one model's place in memory: say whether it is in memory, load it, free it."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

SERVER_CONTROL = "server"                                     # the server holds the model in its own memory and can load and free it
OWN_PROCESS_CONTROL = "own-process"                           # the model runs as a program of its own that lives only while it works
OTHER_PROGRAM_CONTROL = "other-program"                       # another program holds the model: the server cannot say or change it


@dataclass(frozen=True)
class ModelResidencySpec:
    model_id: str
    kind: str                                                 # the kind of the model: a swap frees only models of the same kind
    memory_control: str                                       # one of the three words above
    is_loaded: Callable[[], bool | None]                      # None when the server cannot tell
    load: Callable[[], None] | None = None                    # None when the model cannot be loaded ahead of a request
    unload: Callable[[], None] | None = None                  # None when the server cannot free it
    load_note: str = ""                                       # why `load` is None, or what a load does not do
    # keeps the model in memory when a request loads another model of its kind (only a model that frees itself then needs it)
    keep: Callable[[], None] | None = None
    # the model takes most of the machine's main memory: no other model the server holds stays in memory beside it, of any kind
    needs_room: bool = False


def free_for_room(residency_dict: dict[str, ModelResidencySpec],
                  used_id_list: list[str]) -> list[str]:
    """Free what cannot stay in memory beside the models of `used_id_list`, and give me the freed ids: every other model when one
    of them needs the room, and every model that needs the room itself. The caller holds the model lock."""

    is_room_needed = any(residency_dict[model_id].needs_room for model_id in used_id_list)
    freed_list = []
    for residency in residency_dict.values():
        if residency.model_id in used_id_list or not (is_room_needed or residency.needs_room):
            continue
        if residency.memory_control != SERVER_CONTROL or residency.unload is None or residency.is_loaded() is not True:
            continue
        residency.unload()
        freed_list.append(residency.model_id)

    return freed_list
