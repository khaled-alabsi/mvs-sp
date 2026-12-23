"""On a Mac the model server reads the free memory before a request brings a model into it, and refuses the request when the
model does not fit. Every model here is a stand-in: no model is loaded."""

from __future__ import annotations

import http.client
import json
import threading

from support import harness

from model_server import http_server
from model_server import mac_memory
from model_server import memory_check
from model_server.host_handles import HostHandles
from model_server.memory_check import MemoryReading
from model_server.model_residency import ModelResidencySpec
from model_server.model_residency import OTHER_PROGRAM_CONTROL
from model_server.model_residency import SERVER_CONTROL
from model_server.route_request import RouteRequest
from models.host_device import HostDeviceSpec

GIGABYTE = 2 ** 30
MODELS_PREFIX = http_server.MODELS_PREFIX


def _build_residency(model_id: str,
                     kind: str,
                     is_loaded: bool = False,
                     memory_control: str = SERVER_CONTROL) -> ModelResidencySpec:
    return ModelResidencySpec(model_id=model_id, kind=kind, memory_control=memory_control, is_loaded=lambda: is_loaded)


RESIDENCY_DICT = {"big-voice": _build_residency(model_id="big-voice", kind="speech"),
                  "held-voice": _build_residency(model_id="held-voice", kind="speech", is_loaded=True),
                  "far-voice": _build_residency(model_id="far-voice", kind="speech", memory_control=OTHER_PROGRAM_CONTROL),
                  "enlarger": _build_residency(model_id="enlarger", kind="upscale"),
                  "big-picture": _build_residency(model_id="big-picture", kind="image"),
                  "held-picture": _build_residency(model_id="held-picture", kind="image", is_loaded=True)}


def _find_refusal(free_gb: float,
                  body: dict,
                  kind: str = "speech",
                  method: str = "POST",
                  path: str = "/v1/audio/speech",
                  size_gb: float | None = 9.5) -> str | None:
    reading = MemoryReading(read_free_gb=lambda: free_gb, find_size_bytes=lambda model_id: None if size_gb is None else int(size_gb * GIGABYTE))
    request = RouteRequest(path=path, query="", content_type="application/json", body=json.dumps(body).encode())

    return memory_check.find_memory_refusal(request=request, method=method, kind=kind, residency_dict=RESIDENCY_DICT,
                                            models_prefix=MODELS_PREFIX, reading=reading)


def test_the_free_memory_is_what_a_new_program_can_take_from_the_macs_own_figures():
    memory_text = ("Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:            65536.\n"
                   "Pages active:         999999.\nPages speculative:     65536.\nFile-backed pages:     65536.\n")
    free_gb = mac_memory.calculate_free_gb(memory_text=memory_text)
    harness.check("free, speculative and file-backed pages are counted, active ones are not", free_gb == 3.0, str(free_gb))


def test_a_model_that_does_not_fit_is_refused_and_one_that_fits_is_not():
    refusal = _find_refusal(free_gb=1.2, body={"model": "big-voice"})
    harness.check("the refusal names the model, the free memory and what it needs",
                  refusal is not None and "'big-voice'" in refusal and "1.2 GB" in refusal and "13.5 GB" in refusal, str(refusal))
    harness.check("13.5 GB is enough for a 9.5 GB model", _find_refusal(free_gb=13.5, body={"model": "big-voice"}) is None)
    harness.check("the only model of a kind is meant when the request names none",
                  _find_refusal(free_gb=1.2, body={}, kind="upscale", path="/v1/images/upscale") is not None)


def test_a_request_that_brings_nothing_into_this_servers_memory_is_never_refused():
    harness.check("a model already in memory", _find_refusal(free_gb=0.1, body={"model": "held-voice"}) is None)
    harness.check("a model another program holds", _find_refusal(free_gb=0.1, body={"model": "far-voice"}) is None)
    harness.check("a model whose size is not known", _find_refusal(free_gb=0.1, body={"model": "big-voice"}, size_gb=None) is None)
    harness.check("a request that frees a model",
                  _find_refusal(free_gb=0.1, body={"loaded": False}, kind="", method="PATCH", path=MODELS_PREFIX + "big-voice") is None)
    harness.check("reading the model list", _find_refusal(free_gb=0.1, body={}, kind="", method="GET", path="/v1/models") is None)


def test_the_memory_of_the_picture_model_that_makes_room_is_counted_as_free():
    harness.check("4 GB free and 9.5 GB given back by the other picture model are enough",
                  _find_refusal(free_gb=4.0, body={"model": "big-picture"}, kind="image", path="/v1/images/generations") is None)
    harness.check("a voice does not leave for another voice, so 4 GB stay too little",
                  _find_refusal(free_gb=4.0, body={"model": "big-voice"}) is not None)


def test_the_server_answers_503_and_loads_nothing_when_the_mac_is_full_defect():
    # Defect: the server loaded a model whatever memory was left, and a Mac with 1.2 GB unused restarted while a voice loaded.
    # Fix: on a Mac the server reads the free memory before a model is brought in, and answers HTTP 503 when it does not fit.
    spoken_list = []
    handles = HostHandles(speech_engine_name_list=["big-voice"], speak=spoken_list.append, residency_dict=RESIDENCY_DICT,
                          memory_reading=MemoryReading(read_free_gb=lambda: 1.2, find_size_bytes=lambda model_id: 9 * GIGABYTE))
    server = http_server.build_model_server(host="127.0.0.1", port=0, handles=handles, device=HostDeviceSpec("cpu", "cpu"))
    server.log = lambda line: None
    thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01})
    thread.start()
    try:
        connection = http.client.HTTPConnection(host="127.0.0.1", port=server.server_address[1], timeout=10)
        connection.request("POST", http_server.SPEECH_PATH, body=json.dumps({"model": "big-voice", "input": "Hello.", "voice": "a"}),
                           headers={"Content-Type": "application/json"})
        response = connection.getresponse()
        error = json.loads(response.read())["error"]
        connection.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
    harness.check("HTTP 503 with a type of its own", (response.status, error["type"]) == (503, "not_enough_memory"), str(error))
    harness.check("nothing was spoken", spoken_list == [], str(spoken_list))
