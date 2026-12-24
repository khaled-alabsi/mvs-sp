"""A model that takes most of the machine's main memory (Higgs on a processor) never stands in memory beside another: its run frees
every other model first, and another model's run frees it. Every model is a stand-in."""

from __future__ import annotations

import http.client
import json

import numpy as np
import pytest

from support import harness
from support import model_server_fakes

from model_server import http_server
from model_server.host_handles import HostHandles
from model_server.model_residency import ModelResidencySpec
from model_server.model_residency import SERVER_CONTROL
from models.host_device import HostDeviceSpec

KIND_DICT = {"higgs": "speech", "zonos3": "speech", "whisper-small": "transcription", "ben3": "background-removal"}


def _build_server(loaded_set: set[str],
                  needs_room_set: set[str],
                  event_list: list[str]) -> http_server.ModelServer:
    """Give me a server with the models of `KIND_DICT`, where a freed model leaves `loaded_set` and a spoken line enters its own."""

    def free(model_id: str) -> None:
        event_list.append(f"free {model_id}")
        loaded_set.discard(model_id)

    def speak(request):
        event_list.append(f"speak {request.engine}")
        loaded_set.add(request.engine)
        return np.zeros(10, dtype=np.float32), 24000

    residency_dict = {model_id: ModelResidencySpec(model_id=model_id, kind=kind, memory_control=SERVER_CONTROL,
                                                   is_loaded=lambda model_id=model_id: model_id in loaded_set,
                                                   load=lambda model_id=model_id: loaded_set.add(model_id),
                                                   unload=lambda model_id=model_id: free(model_id),
                                                   needs_room=model_id in needs_room_set)
                      for model_id, kind in KIND_DICT.items()}
    server = http_server.build_model_server(host="127.0.0.1", port=0, device=HostDeviceSpec("cpu", "cpu"),
                                            handles=HostHandles(speech_engine_name_list=["higgs", "zonos3"], speak=speak,
                                                                residency_dict=residency_dict))
    server.log = lambda line: None

    return server


def _send(server: http_server.ModelServer,
          method: str,
          path: str,
          body: dict) -> int:
    connection = http.client.HTTPConnection("127.0.0.1", server.server_address[1], timeout=10)
    connection.request(method, path, body=json.dumps(body), headers={"Content-Type": "application/json"})
    response = connection.getresponse()
    response.read()
    connection.close()

    return response.status


def _speak(server: http_server.ModelServer,
           model: str) -> int:
    return _send(server=server, method="POST", path="/v1/audio/speech",
                 body={"model": model, "voice": "v", "input": "Hi.", "speed": 1.0, "response_format": "wav", "language": "en"})


@pytest.mark.parametrize(("needs_room_set", "loaded", "model", "expected"), [
    ({"higgs"}, {"zonos3", "whisper-small", "ben3"}, "higgs", ["free zonos3", "free whisper-small", "free ben3", "speak higgs"]),
    ({"higgs"}, {"higgs", "whisper-small"}, "zonos3", ["free higgs", "speak zonos3"]),
    ({"higgs"}, {"higgs"}, "higgs", ["speak higgs"]),
    (set(), {"higgs", "whisper-small"}, "zonos3", ["speak zonos3"])])
def test_a_run_frees_only_the_models_that_have_no_room_beside_its_own(needs_room_set, loaded, model, expected):
    event_list: list[str] = []
    server = _build_server(loaded_set=set(loaded), needs_room_set=needs_room_set, event_list=event_list)
    with model_server_fakes.serving(server):
        status = _speak(server=server, model=model)
    harness.check("the line is spoken after exactly these models were freed", (status, event_list) == (200, expected),
                  f"{status} {event_list}")


def test_a_load_ahead_of_a_model_that_needs_the_room_frees_every_other_kind_too():
    event_list: list[str] = []
    loaded_set = {"zonos3", "ben3"}
    server = _build_server(loaded_set=loaded_set, needs_room_set={"higgs"}, event_list=event_list)
    with model_server_fakes.serving(server):
        status = _send(server=server, method="PATCH", path="/v1/models/higgs", body={"loaded": True})
    harness.check("the voice and the cut-out model are freed and only Higgs is in memory",
                  (status, event_list, loaded_set) == (200, ["free zonos3", "free ben3"], {"higgs"}), f"{status} {event_list} {loaded_set}")
