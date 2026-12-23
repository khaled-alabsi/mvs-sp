"""Refuses a request whose model does not fit into the free memory, before the model is loaded: on a Mac the models share the
memory of every other program, and a model that does not fit can bring the whole computer down."""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Callable

from model_server import idle_unloader
from model_server.model_residency import ModelResidencySpec
from model_server.model_residency import OTHER_PROGRAM_CONTROL
from model_server.model_residency import SERVER_CONTROL
from model_server.route_request import RouteRequest

SPARE_GB = 4.0                                                # what a model takes while it works, beside its files, and the rest of the Mac
SWAPPED_KIND = "image"                                        # the kind whose model in memory leaves when a request names another one


@dataclass(frozen=True)
class MemoryReading:
    read_free_gb: Callable[[], float]                         # the GB a new program can take now
    find_size_bytes: Callable[[str], int | None]              # a model's id to the bytes of its files, None when not known


def _find_wanted_model(request: RouteRequest,
                       method: str,
                       kind: str,
                       residency_dict: dict[str, ModelResidencySpec],
                       models_prefix: str) -> ModelResidencySpec | None:
    """Give me the model the request needs in memory: the one a load names, the one a run names, or the only one of the
    run's kind; None when the request needs none or does not say which."""

    if method == "PATCH" and request.path.startswith(models_prefix):
        try:
            body = json.loads(request.body or b"{}")
        except ValueError:                                    # not JSON: the route itself answers what is wrong with it
            return None
        is_load = isinstance(body, dict) and body.get("loaded") is True
        return residency_dict.get(request.path[len(models_prefix):]) if is_load else None
    if method != "POST" or not kind:
        return None
    named = idle_unloader.read_model_field(request=request)
    if named is not None:
        return residency_dict.get(named)
    kind_list = [residency for residency in residency_dict.values() if residency.kind == kind]

    return kind_list[0] if len(kind_list) == 1 else None


def find_memory_refusal(request: RouteRequest,
                        method: str,
                        kind: str,
                        residency_dict: dict[str, ModelResidencySpec],
                        models_prefix: str,
                        reading: MemoryReading) -> str | None:
    """Give me why the request's model cannot be loaded now, in plain words, or None when it is in memory already, fits, or
    its size is not known."""

    wanted = _find_wanted_model(request=request, method=method, kind=kind, residency_dict=residency_dict, models_prefix=models_prefix)
    if wanted is None or wanted.memory_control == OTHER_PROGRAM_CONTROL or wanted.is_loaded():
        return None
    size_bytes = reading.find_size_bytes(wanted.model_id)
    if size_bytes is None:
        return None
    needed_gb = size_bytes / 2 ** 30 + SPARE_GB
    free_gb = reading.read_free_gb()
    if method == "PATCH" or wanted.kind == SWAPPED_KIND:      # the models that leave first give their memory back
        leaving_list = [other.model_id for other in residency_dict.values()
                        if other.kind == wanted.kind and other.memory_control == SERVER_CONTROL and other.is_loaded()]
        free_gb += sum((reading.find_size_bytes(model_id) or 0) for model_id in leaving_list) / 2 ** 30
    if free_gb >= needed_gb:
        return None

    return (f"the {wanted.kind} model {wanted.model_id!r} is not loaded: this computer has {free_gb:.1f} GB of free memory and the "
            f"model needs {needed_gb:.1f} GB. Close other models and builds, then ask again")
