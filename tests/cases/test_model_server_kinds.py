"""Every kind of model beside the voices through the model server: transcription, pictures, background removal, enlarging,
pointing, SVG drawings, music and the presenter's clips, each asked over HTTP as a program asks it. Every model here is a
stand-in: no model is loaded."""

from __future__ import annotations

import base64
import http.client
import io
import json
import sys
import threading
import time
from collections.abc import Callable
from pathlib import Path

import numpy as np
import soundfile
from PIL import Image
from PIL import ImageDraw

from support import harness
from support import model_server_fakes

import config
from cli import serve_models_command
from model_server import endpoint_replies
from model_server import http_server
from model_server.host_handles import HostHandles
from model_server.multipart_form import MultipartFormRefusedError
from model_server.multipart_form import read_multipart_form
from models.host_device import HostDeviceSpec
from models.model_endpoint import ModelEndpointSpec
from models.model_endpoint import MultipartFileSpec
from models.model_endpoint_errors import ModelEndpointError
from models.music_request import MadeMusicResult
from models.music_request import MusicRequest
from models.picture_request import PictureRequest
from models.picture_request_errors import PictureRequestRefusedError
from models.server_model_errors import GraphicsCardBusyError
from models.transcription_errors import TranscriptionRefusedError
from services import image_generation_service
from services import music_generation_service
from services import server_model_service
from services import image_wire_service
from services import model_endpoint_client
from services import presenter_service
from services import transcription_service
from services import vidu_avatar_service

CPU = HostDeviceSpec("cpu", "cpu")
WEBM_START = b"\x1a\x45\xdf\xa3"


def _build_server(handles: HostHandles) -> http_server.ModelServer:
    server = http_server.build_model_server(host="127.0.0.1", port=0, handles=handles, device=CPU)
    server.log = lambda line: None                            # the request lines are not the test's output

    return server


def _build_url(server: http_server.ModelServer) -> str:
    return f"http://127.0.0.1:{server.server_address[1]}/v1"


def _build_endpoint(server: http_server.ModelServer) -> ModelEndpointSpec:
    return ModelEndpointSpec(base_url=_build_url(server), api_key_env="", timeout_s=10)


def _build_png(picture: Image.Image) -> bytes:
    buffer = io.BytesIO()
    picture.save(buffer, format="PNG")

    return buffer.getvalue()


def _find_refusal(action) -> ModelEndpointError | None:
    """Give me the refusal `action` ends in, or None when it was served."""

    try:
        action()
    except ModelEndpointError as refused:
        return refused

    return None


# ---------------------------------------------------------------- the form the server reads


def test_a_multipart_form_gives_its_fields_as_text_and_its_files_as_the_exact_bytes():
    # Defect: a body cut at the first line break inside a file would hand the model a damaged recording. The file here holds
    # every byte value, line breaks and a boundary-like line.
    content = bytes(range(256)) + b"\r\n--not-the-boundary\r\n" + bytes(range(255, -1, -1))
    boundary = "xyz-boundary"
    body = model_endpoint_client._build_multipart_body(
        boundary=boundary, field_dict={"model": "whisper-small", "language": "de"},
        file_dict={"file": MultipartFileSpec(file_name="recording.webm", content=content, media_type="audio/webm")})
    form = read_multipart_form(content_type=f"multipart/form-data; boundary={boundary}", body=body)
    harness.check("the fields come back as text", form.field_dict == {"model": "whisper-small", "language": "de"},
                  str(form.field_dict))
    harness.check("the file comes back with its name, type and every byte",
                  form.file_dict["file"] == MultipartFileSpec(file_name="recording.webm", content=content,
                                                              media_type="audio/webm"), str(form.file_dict)[:120])
    for name, content_type, wanted in (("a JSON request", "application/json", "multipart/form-data"),
                                       ("a form with no boundary", "multipart/form-data", "boundary")):
        try:
            read_multipart_form(content_type=content_type, body=b"{}")
            harness.check(f"{name} is refused", False, "it was read")
        except MultipartFormRefusedError as refused:
            harness.check(f"{name} is refused saying {wanted!r}", wanted in str(refused), str(refused))


# ---------------------------------------------------------------- step 5: transcription


class _StandInTranscriber:
    """Writes down every recording it is given and answers a fixed sentence."""

    def __init__(self) -> None:
        self.call_list: list[tuple[bytes, str]] = []

    def __call__(self,
                 audio_bytes: bytes,
                 language: str) -> str:
        self.call_list.append((audio_bytes, language))

        return "a doodle waves"


def _send_recording(endpoint: ModelEndpointSpec,
                    recording: bytes,
                    language: str) -> dict:
    file = MultipartFileSpec(file_name="recording.webm", content=recording, media_type="audio/webm")

    return model_endpoint_client.send_multipart(endpoint=endpoint, path="audio/transcriptions",
                                                field_dict={"model": "whisper-small", "language": language},
                                                file_dict={"file": file})


def test_a_recording_sent_to_the_transcriptions_route_comes_back_as_words():
    transcriber = _StandInTranscriber()
    server = _build_server(HostHandles(transcribe=transcriber))
    recording = WEBM_START + b"\r\n recording bytes \r\n"
    with model_server_fakes.serving(server):
        answer = _send_recording(endpoint=_build_endpoint(server), recording=recording, language="de")
    harness.check("the answer holds the words", answer == {"text": "a doodle waves"}, str(answer))
    harness.check("the transcriber got the recording's exact bytes and the language",
                  transcriber.call_list == [(recording, "de")], str([(len(a), b) for a, b in transcriber.call_list]))


def test_the_transcriber_and_the_presenter_are_listed_by_name_and_kind():
    handles = HostHandles(transcribe=_StandInTranscriber(), transcription_model_name=transcription_service.TRANSCRIPTION_MODEL,
                          make_clip=_StandInClipMaker(), presenter_model_name_list=[presenter_service.FLASHHEAD_MODEL])
    listed = json.loads(endpoint_replies.build_models_reply(handles=handles, device=CPU).body)["data"]
    harness.check("each is listed under the name a request gives", {(item["id"], item["kind"]) for item in listed}
                  == {("whisper-small", "transcription"), ("flashhead", "presenter")}, str(listed))


def test_a_transcriber_that_fails_is_answered_with_its_reason():
    failing = _build_server(HostHandles(transcribe=lambda audio_bytes, language: (_ for _ in ()).throw(
        RuntimeError("out of memory"))))
    with model_server_fakes.serving(failing):
        refused = _find_refusal(lambda: _send_recording(endpoint=_build_endpoint(failing), recording=WEBM_START + b"xx",
                                                        language="en"))
    harness.check("the answer is HTTP 500 with the reason", refused is not None and refused.status == 500
                  and "out of memory" in str(refused), str(refused))


def test_the_server_refuses_a_transcription_request_with_no_recording_and_one_the_model_cannot_read():
    def unreadable(audio_bytes: bytes,
                   language: str) -> str:
        raise TranscriptionRefusedError("The studio could not read this recording.")

    server = _build_server(HostHandles(transcribe=unreadable))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        no_file = _find_refusal(lambda: model_endpoint_client.send_multipart(
            endpoint=endpoint, path="audio/transcriptions", field_dict={"model": "x"}, file_dict={}))
        bad_file = _find_refusal(lambda: model_endpoint_client.send_multipart(
            endpoint=endpoint, path="audio/transcriptions", field_dict={"model": "x"},
            file_dict={"file": MultipartFileSpec(file_name="a.webm", content=b"zz", media_type="audio/webm")}))
        not_multipart = _find_refusal(lambda: model_endpoint_client.send_json(
            endpoint=endpoint, path="audio/transcriptions", body={"model": "x"}))
    harness.check("a request with no `file` is HTTP 400 naming the part", no_file is not None and no_file.status == 400
                  and "'file'" in str(no_file), str(no_file))
    harness.check("a recording the model cannot read is HTTP 400 with the reason", bad_file is not None
                  and bad_file.status == 400 and "could not read this recording" in str(bad_file), str(bad_file))
    harness.check("a JSON request is HTTP 400", not_multipart is not None and not_multipart.status == 400, str(not_multipart))


# ---------------------------------------------------------------- step 6: pictures


class _StandInPainter:
    """Draws a flat picture for every request it is given and keeps the requests."""

    def __init__(self) -> None:
        self.request_list: list[PictureRequest] = []

    def __call__(self,
                 request: PictureRequest) -> Image.Image:
        self.request_list.append(request)

        return Image.new("RGB", (request.width_px or 64, request.height_px or 64), (104, 195, 107))


def test_the_picture_body_is_written_and_read_by_one_pair_of_functions_and_a_bad_body_is_refused_by_field():
    request = PictureRequest(model="klein", prompt="a red ball", width_px=512, height_px=512, seed=3, steps=4, guidance=1.5)
    body = image_wire_service.build_picture_request_body(request=request)
    harness.check("what one side writes the other reads back whole",
                  image_wire_service.read_picture_request_body(body=json.loads(json.dumps(body))) == request, str(body))
    bare = image_wire_service.read_picture_request_body(body={"model": "klein", "prompt": "a ball"})
    harness.check("a body with only a model and words has no size, seed, steps or guidance of its own",
                  (bare.width_px, bare.height_px, bare.seed, bare.steps, bare.guidance) == (None, None, None, None, None),
                  str(bare))
    for name, broken, field in (("no words", {**body, "prompt": ""}, "prompt"), ("no model", {**body, "model": None}, "model"),
                                ("a text seed", {**body, "seed": "seven"}, "seed"),
                                ("a text guidance", {**body, "guidance": "high"}, "guidance"),
                                ("a size with a letter", {**body, "size": "big"}, "size")):
        try:
            image_wire_service.read_picture_request_body(body=broken)
            harness.check(f"{name} is refused", False, "it was read")
        except PictureRequestRefusedError as refused:
            harness.check(f"{name} is refused by the field {field!r}", field in str(refused), str(refused))


def test_a_picture_model_that_fails_is_answered_with_its_reason():
    failing = _build_server(HostHandles(picture_model_name_list=["klein"],
                                        draw_picture=lambda request: (_ for _ in ()).throw(RuntimeError("out of memory"))))
    with model_server_fakes.serving(failing):
        refused = _find_refusal(lambda: model_endpoint_client.send_json(
            endpoint=_build_endpoint(failing), path="images/generations",
            body={"model": "klein", "prompt": "a ball", "n": 1, "response_format": "b64_json"}))
    harness.check("the answer is HTTP 500 with the model's reason", refused is not None and refused.status == 500
                  and "out of memory" in str(refused), str(refused))


def test_the_server_refuses_a_picture_request_for_a_model_it_does_not_serve_and_a_body_it_cannot_read():
    painter = _StandInPainter()
    server = _build_server(HostHandles(picture_model_name_list=["klein"], draw_picture=painter))
    good = {"model": "klein", "prompt": "a ball", "n": 1, "response_format": "b64_json"}
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        answer = model_endpoint_client.send_json(endpoint=endpoint, path="images/generations", body={**good, "seed": 5,
                                                                                                    "size": "128x128"})
        for name, body, status, wanted in (("an unserved model", {**good, "model": "sdxs"}, 404, "'sdxs'"),
                                           ("two pictures", {**good, "n": 2}, 400, "n"),
                                           ("a URL answer", {**good, "response_format": "url"}, 400, "response_format"),
                                           ("a size with a side that is no multiple of 16", {**good, "size": "128x70"}, 400,
                                            "size")):
            refused = _find_refusal(lambda: model_endpoint_client.send_json(endpoint=endpoint, path="images/generations",
                                                                            body=body))
            harness.check(f"{name} is HTTP {status} naming {wanted!r}", refused is not None and refused.status == status
                          and wanted in str(refused), str(refused))
    item = answer["data"][0]
    picture = Image.open(io.BytesIO(base64.b64decode(item["b64_json"])))
    harness.check("a good request is drawn once, with its seed and size, and answers the picture as base64",
                  [(r.model, r.seed, r.width_px, r.height_px) for r in painter.request_list] == [("klein", 5, 128, 128)]
                  and picture.size == (128, 128), str(painter.request_list))


def test_a_server_that_draws_no_pictures_has_no_edits_route():
    server = _build_server(HostHandles())
    with model_server_fakes.serving(server):
        no_edits = _find_refusal(lambda: model_endpoint_client.send_multipart(
            endpoint=_build_endpoint(server), path="images/edits", field_dict={}, file_dict={}))
    harness.check("the server answers HTTP 404 to /v1/images/edits", no_edits is not None and no_edits.status == 404, str(no_edits))


# ---------------------------------------------------------------- background removal and models the machine lacks


class _StandInRemover:
    """Clears the picture's left half, as a background remover would its background; keeps the bytes it was sent."""

    def __init__(self) -> None:
        self.picture_list: list[bytes] = []

    def __call__(self,
                 picture_bytes: bytes) -> Image.Image:
        self.picture_list.append(picture_bytes)
        try:
            picture = Image.open(io.BytesIO(picture_bytes)).convert("RGBA")
        except OSError as unreadable:
            raise ValueError(f"the file is not a picture: {unreadable}") from unreadable
        ImageDraw.Draw(picture).rectangle((0, 0, picture.width // 2 - 1, picture.height - 1), fill=(0, 0, 0, 0))

        return picture


def _send_picture(endpoint: ModelEndpointSpec,
                  field_dict: dict[str, str],
                  picture_bytes: bytes | None) -> dict:
    file_dict = {} if picture_bytes is None else {
        "image": MultipartFileSpec(file_name="photo.png", content=picture_bytes, media_type="image/png")}

    return model_endpoint_client.send_multipart(endpoint=endpoint, path="images/background-removal", field_dict=field_dict,
                                                file_dict=file_dict)


def test_a_picture_sent_to_the_background_removal_route_comes_back_as_a_png_with_its_background_clear():
    remover = _StandInRemover()
    photo = _build_png(Image.new("RGB", (40, 20), (200, 120, 40)))
    server = _build_server(HostHandles(background_removal_model_name="ben3", remove_background=remover))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        answer = _send_picture(endpoint=endpoint, field_dict={"model": "ben3"}, picture_bytes=photo)
        answer_named_by_nothing = _send_picture(endpoint=endpoint, field_dict={}, picture_bytes=photo)
    cutout = Image.open(io.BytesIO(base64.b64decode(answer["data"][0]["b64_json"])))
    harness.check("`GET /v1/models` lists ben3 as a background remover",
                  {"id": "ben3", "kind": "background-removal"} in [{"id": m["id"], "kind": m["kind"]} for m in listed["data"]],
                  str(listed))
    harness.check("the answer is a PNG of the picture's size, its left corner clear and its right corner kept",
                  cutout.format == "PNG" and cutout.size == (40, 20) and cutout.getpixel((0, 0))[3] == 0
                  and cutout.getpixel((39, 0))[3] == 255, str((cutout.format, cutout.size)))
    harness.check("the remover got the picture's exact bytes, and a request naming no model is served by ben3 too",
                  remover.picture_list == [photo, photo] and "b64_json" in answer_named_by_nothing["data"][0],
                  str(len(remover.picture_list)))


def test_the_background_removal_route_refuses_a_form_with_no_picture_a_file_that_is_no_picture_and_an_unknown_model():
    server = _build_server(HostHandles(background_removal_model_name="ben3", remove_background=_StandInRemover()))
    photo = _build_png(Image.new("RGB", (8, 8), (0, 0, 0)))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        for name, field_dict, picture_bytes, status, wanted in (
                ("a form with no picture", {"model": "ben3"}, None, 400, "'image'"),
                ("a file that is no picture", {"model": "ben3"}, b"not a picture", 400, "not a picture"),
                ("a model the server does not know", {"model": "rembg"}, photo, 404, "'rembg'")):
            refused = _find_refusal(lambda: _send_picture(endpoint=endpoint, field_dict=field_dict, picture_bytes=picture_bytes))
            harness.check(f"{name} is HTTP {status} naming {wanted!r}", refused is not None and refused.status == status
                          and wanted in str(refused), str(refused))


class _StandInEnlarger:
    """Makes the picture four times as wide and as tall, as a photo enlarger would; keeps the bytes it was sent."""

    def __init__(self) -> None:
        self.picture_list: list[bytes] = []

    def __call__(self,
                 picture_bytes: bytes) -> Image.Image:
        self.picture_list.append(picture_bytes)
        try:
            picture = Image.open(io.BytesIO(picture_bytes)).convert("RGB")
        except OSError as unreadable:
            raise ValueError(f"the file is not a picture: {unreadable}") from unreadable

        return picture.resize((picture.width * 4, picture.height * 4))


def _send_picture_to_enlarge(endpoint: ModelEndpointSpec,
                             field_dict: dict[str, str],
                             picture_bytes: bytes | None) -> dict:
    file_dict = {} if picture_bytes is None else {
        "image": MultipartFileSpec(file_name="photo.png", content=picture_bytes, media_type="image/png")}

    return model_endpoint_client.send_multipart(endpoint=endpoint, path="images/upscale", field_dict=field_dict,
                                                file_dict=file_dict)


def test_a_photo_sent_to_the_upscale_route_comes_back_four_times_as_large_as_a_png():
    enlarger = _StandInEnlarger()
    photo = _build_png(Image.new("RGB", (40, 20), (200, 120, 40)))
    server = _build_server(HostHandles(upscale_model_name="4x-nomos8k-dat", upscale=enlarger))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        answer = _send_picture_to_enlarge(endpoint=endpoint, field_dict={"model": "4x-nomos8k-dat"}, picture_bytes=photo)
        answer_named_by_nothing = _send_picture_to_enlarge(endpoint=endpoint, field_dict={}, picture_bytes=photo)
    enlarged = Image.open(io.BytesIO(base64.b64decode(answer["data"][0]["b64_json"])))
    harness.check("`GET /v1/models` lists 4x-nomos8k-dat as an upscaler",
                  {"id": "4x-nomos8k-dat", "kind": "upscale"} in [{"id": m["id"], "kind": m["kind"]} for m in listed["data"]],
                  str(listed))
    harness.check("the answer is a PNG four times as wide and as tall as the photo",
                  enlarged.format == "PNG" and enlarged.size == (160, 80), str((enlarged.format, enlarged.size)))
    harness.check("the enlarger got the photo's exact bytes, and a request naming no model is served by it too",
                  enlarger.picture_list == [photo, photo] and "b64_json" in answer_named_by_nothing["data"][0],
                  str(len(enlarger.picture_list)))


def test_the_upscale_route_refuses_no_picture_a_file_that_is_no_picture_an_unknown_and_a_missing_model():
    photo = _build_png(Image.new("RGB", (8, 8), (0, 0, 0)))
    server = _build_server(HostHandles(upscale_model_name="4x-nomos8k-dat", upscale=_StandInEnlarger()))
    missing_server = _build_server(HostHandles(upscale_model_name="4x-nomos8k-dat", upscale=_StandInEnlarger(),
                                               missing_model_name_list=["4x-nomos8k-dat"]))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        for name, field_dict, picture_bytes, status, wanted in (
                ("a form with no picture", {"model": "4x-nomos8k-dat"}, None, 400, "'image'"),
                ("a file that is no picture", {}, b"not a picture", 400, "not a picture"),
                ("a model the server does not know", {"model": "esrgan"}, photo, 404, "'esrgan'")):
            refused = _find_refusal(lambda: _send_picture_to_enlarge(endpoint=endpoint, field_dict=field_dict,
                                                                     picture_bytes=picture_bytes))
            harness.check(f"{name} is HTTP {status} naming {wanted!r}", refused is not None and refused.status == status
                          and wanted in str(refused), str(refused))
    with model_server_fakes.serving(missing_server):
        missing_endpoint = _build_endpoint(missing_server)
        listed = model_endpoint_client.get_json(endpoint=missing_endpoint, path="models")
        not_installed = _find_refusal(lambda: _send_picture_to_enlarge(endpoint=missing_endpoint, field_dict={},
                                                                       picture_bytes=photo))
    harness.check("an enlarger the machine lacks is not listed",
                  "4x-nomos8k-dat" not in [m["id"] for m in listed["data"] if m.get("installed", True)], str(listed))
    harness.check("its request is HTTP 503 naming the setup command",
                  not_installed is not None and not_installed.status == 503
                  and "setup-model-server" in str(not_installed), str(not_installed))


def test_a_model_the_machine_lacks_is_not_listed_and_its_request_is_http_503_naming_the_setup_command():
    remover, painter = _StandInRemover(), _StandInPainter()
    server = _build_server(HostHandles(background_removal_model_name="ben3", remove_background=remover,
                                       picture_model_name_list=["klein"], draw_picture=painter,
                                       missing_model_name_list=["ben3", "sdxs"]))
    photo = _build_png(Image.new("RGB", (8, 8), (0, 0, 0)))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        no_ben3 = _find_refusal(lambda: _send_picture(endpoint=endpoint, field_dict={"model": "ben3"}, picture_bytes=photo))
        no_sdxs = _find_refusal(lambda: model_endpoint_client.send_json(
            endpoint=endpoint, path="images/generations",
            body={"model": "sdxs", "prompt": "a ball", "n": 1, "response_format": "b64_json"}))
        drawn = model_endpoint_client.send_json(endpoint=endpoint, path="images/generations",
                                                body={"model": "klein", "prompt": "a ball", "n": 1,
                                                      "response_format": "b64_json"})
    listed_name_list = [model["id"] for model in listed["data"]]
    harness.check("the models the machine lacks are not listed, the one it holds is",
                  "ben3" not in listed_name_list and "sdxs" not in listed_name_list and "klein" in listed_name_list,
                  str(listed_name_list))
    for name, refused, model in (("background removal", no_ben3, "ben3"), ("a picture", no_sdxs, "sdxs")):
        harness.check(f"{name} with a model the machine lacks is HTTP 503 naming {model!r} and `mvs-sp setup-model-server`",
                      refused is not None and refused.status == 503 and f"'{model}'" in str(refused)
                      and "mvs-sp setup-model-server" in str(refused), str(refused))
    harness.check("no model ran for a missing model, and the model it holds still draws",
                  remover.picture_list == [] and [request.model for request in painter.request_list] == ["klein"]
                  and "b64_json" in drawn["data"][0], str(painter.request_list))


# ---------------------------------------------------------------- pointing at what a sentence names


class _StandInPointer:
    """Points at the picture's centre and one corner under the sentence's own words; keeps what it was asked."""

    def __init__(self) -> None:
        self.request_list: list[tuple[bytes, str]] = []

    def __call__(self,
                 picture_bytes: bytes,
                 prompt: str) -> list[dict]:
        self.request_list.append((picture_bytes, prompt))
        try:
            picture = Image.open(io.BytesIO(picture_bytes))
        except OSError as unreadable:
            raise ValueError(f"the file is not a picture: {unreadable}") from unreadable

        return [{"label": prompt, "x": picture.width / 2, "y": picture.height / 2}, {"label": prompt, "x": 0.0, "y": 0.0}]


def _send_pointing(endpoint: ModelEndpointSpec,
                   field_dict: dict[str, str],
                   picture_bytes: bytes | None) -> dict:
    file_dict = {} if picture_bytes is None else {
        "image": MultipartFileSpec(file_name="photo.png", content=picture_bytes, media_type="image/png")}

    return model_endpoint_client.send_multipart(endpoint=endpoint, path="images/points", field_dict=field_dict,
                                                file_dict=file_dict)


def test_a_picture_and_a_sentence_sent_to_the_points_route_come_back_as_the_points_the_pointer_named():
    pointer = _StandInPointer()
    photo = _build_png(Image.new("RGB", (40, 20), (200, 120, 40)))
    server = _build_server(HostHandles(pointing_model_name="molmo3", find_points=pointer))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        answer = _send_pointing(endpoint=endpoint, field_dict={"model": "molmo3", "prompt": "Point to each engine."},
                                picture_bytes=photo)
        answer_named_by_nothing = _send_pointing(endpoint=endpoint, field_dict={"prompt": "Point to the tail."},
                                                 picture_bytes=photo)
    harness.check("`GET /v1/models` lists molmo3 as a pointer",
                  {"id": "molmo3", "kind": "pointing"} in [{"id": m["id"], "kind": m["kind"]} for m in listed["data"]],
                  str(listed))
    harness.check("the answer names the model and holds every point with its label, in the picture's pixels",
                  answer["model"] == "molmo3" and answer["data"] == [
                      {"label": "Point to each engine.", "x": 20.0, "y": 10.0},
                      {"label": "Point to each engine.", "x": 0.0, "y": 0.0}], str(answer))
    harness.check("the pointer got the picture's exact bytes and the sentence, and a request naming no model is served",
                  pointer.request_list == [(photo, "Point to each engine."), (photo, "Point to the tail.")]
                  and len(answer_named_by_nothing["data"]) == 2, str(pointer.request_list)[:200])


def test_the_points_route_refuses_a_form_with_no_picture_no_sentence_a_file_that_is_no_picture_and_an_unknown_model():
    pointer = _StandInPointer()
    server = _build_server(HostHandles(pointing_model_name="molmo3", find_points=pointer,
                                       missing_model_name_list=["molmo3-missing"]))
    photo = _build_png(Image.new("RGB", (8, 8), (0, 0, 0)))
    asked = {"prompt": "Point to the dot."}
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        for name, field_dict, picture_bytes, status, wanted in (
                ("a form with no picture", asked, None, 400, "'image'"),
                ("a form with no sentence", {"model": "molmo3"}, photo, 400, "'prompt'"),
                ("a file that is no picture", asked, b"not a picture", 400, "not a picture"),
                ("a model the server does not know", {**asked, "model": "florence"}, photo, 404, "'florence'"),
                ("a model the machine lacks", {**asked, "model": "molmo3-missing"}, photo, 503, "mvs-sp setup-model-server")):
            refused = _find_refusal(lambda: _send_pointing(endpoint=endpoint, field_dict=field_dict,
                                                           picture_bytes=picture_bytes))
            harness.check(f"{name} is HTTP {status} naming {wanted!r}", refused is not None and refused.status == status
                          and wanted in str(refused), str(refused))
    harness.check("the pointer ran only for the file that is no picture", [prompt for _, prompt in pointer.request_list]
                  == ["Point to the dot."], str(pointer.request_list)[:200])


def test_molmo3_missing_is_not_listed_and_its_points_request_is_http_503():
    server = _build_server(HostHandles(pointing_model_name="molmo3", find_points=_StandInPointer(),
                                       missing_model_name_list=["molmo3"]))
    photo = _build_png(Image.new("RGB", (8, 8), (0, 0, 0)))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        refused = _find_refusal(lambda: _send_pointing(endpoint=endpoint, field_dict={"prompt": "Point to the dot."},
                                                       picture_bytes=photo))
    harness.check("molmo3 is not listed", "molmo3" not in [model["id"] for model in listed["data"]], str(listed))
    harness.check("its request is HTTP 503 naming 'molmo3' and the setup command", refused is not None
                  and refused.status == 503 and "'molmo3'" in str(refused) and "mvs-sp setup-model-server" in str(refused),
                  str(refused))


# ---------------------------------------------------------------- a picture redrawn as an SVG drawing


class _StandInDrawer:
    """Redraws the picture as one rectangle of its size; keeps the bytes it was sent."""

    def __init__(self) -> None:
        self.picture_list: list[bytes] = []

    def __call__(self,
                 picture_bytes: bytes) -> str:
        self.picture_list.append(picture_bytes)
        try:
            picture = Image.open(io.BytesIO(picture_bytes))
        except OSError as unreadable:
            raise ValueError(f"the file is not a picture: {unreadable}") from unreadable

        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{picture.width}" height="{picture.height}">'
                f'<rect id="body" width="{picture.width}" height="{picture.height}"/></svg>')


def _send_svg(endpoint: ModelEndpointSpec,
              field_dict: dict[str, str],
              picture_bytes: bytes | None) -> dict:
    file_dict = {} if picture_bytes is None else {
        "image": MultipartFileSpec(file_name="photo.png", content=picture_bytes, media_type="image/png")}

    return model_endpoint_client.send_multipart(endpoint=endpoint, path="images/svg", field_dict=field_dict,
                                                file_dict=file_dict)


def test_a_picture_sent_to_the_svg_route_comes_back_as_the_drawing_the_drawer_made():
    drawer = _StandInDrawer()
    photo = _build_png(Image.new("RGB", (40, 20), (200, 120, 40)))
    server = _build_server(HostHandles(svg_drawing_model_name="unlimited-svg", draw_svg=drawer))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        answer = _send_svg(endpoint=endpoint, field_dict={"model": "unlimited-svg"}, picture_bytes=photo)
        answer_named_by_nothing = _send_svg(endpoint=endpoint, field_dict={}, picture_bytes=photo)
    harness.check("`GET /v1/models` lists unlimited-svg as an SVG drawer",
                  {"id": "unlimited-svg", "kind": "svg-drawing"}
                  in [{"id": m["id"], "kind": m["kind"]} for m in listed["data"]], str(listed))
    harness.check("the answer names the model and holds the drawing as text",
                  answer["model"] == "unlimited-svg" and answer["data"][0]["svg"].startswith("<svg")
                  and 'width="40"' in answer["data"][0]["svg"], str(answer)[:200])
    harness.check("the drawer got the picture's exact bytes, and a request naming no model is served too",
                  drawer.picture_list == [photo, photo] and "svg" in answer_named_by_nothing["data"][0],
                  str(len(drawer.picture_list)))


def test_the_svg_route_refuses_a_form_with_no_picture_a_file_that_is_no_picture_an_unknown_and_a_missing_model():
    server = _build_server(HostHandles(svg_drawing_model_name="unlimited-svg", draw_svg=_StandInDrawer(),
                                       missing_model_name_list=["unlimited-svg"]))
    photo = _build_png(Image.new("RGB", (8, 8), (0, 0, 0)))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        cases = [("a form with no picture", {"model": "unlimited-svg"}, None, 400, "'image'"),
                 ("a model the server does not know", {"model": "starvector"}, photo, 404, "'starvector'"),
                 ("the model the machine lacks", {}, photo, 503, "mvs-sp setup-model-server")]
        refusal_list = [(name, status, wanted, _find_refusal(
            lambda field_dict=field_dict, picture_bytes=picture_bytes: _send_svg(
                endpoint=endpoint, field_dict=field_dict, picture_bytes=picture_bytes)))
            for name, field_dict, picture_bytes, status, wanted in cases]
    for name, status, wanted, refused in refusal_list:
        harness.check(f"{name} is HTTP {status} naming {wanted!r}", refused is not None and refused.status == status
                      and wanted in str(refused), str(refused))
    harness.check("the missing drawer is not listed", "unlimited-svg" not in [m["id"] for m in listed["data"]],
                  str(listed))
    installed = _build_server(HostHandles(svg_drawing_model_name="unlimited-svg", draw_svg=_StandInDrawer()))
    with model_server_fakes.serving(installed):
        no_picture = _find_refusal(lambda: _send_svg(endpoint=_build_endpoint(installed), field_dict={},
                                                     picture_bytes=b"not a picture"))
    harness.check("a file that is no picture is HTTP 400 saying so", no_picture is not None and no_picture.status == 400
                  and "not a picture" in str(no_picture), str(no_picture))


# ---------------------------------------------------------------- music


def _send_delete(server: http_server.ModelServer,
                 path: str) -> tuple[int, bool]:
    """Send a DELETE and give me the status and whether the answer says it is deleted."""

    connection = http.client.HTTPConnection("127.0.0.1", server.server_address[1], timeout=10)
    try:
        connection.request("DELETE", path)
        answer = connection.getresponse()

        return answer.status, json.loads(answer.read()).get("deleted", False)
    finally:
        connection.close()


class _StandInMusicMaker:
    """Gives a quiet tone as long as asked, at 32,000 samples a second; keeps each call; refuses past 30 s as the real one does."""

    def __init__(self) -> None:
        self.request_list: list[MusicRequest] = []
        self.call_list: list[tuple[str, str, float]] = []

    def __call__(self,
                 request: MusicRequest) -> MadeMusicResult:
        self.request_list.append(request)
        self.call_list.append((request.model, request.description, request.seconds))
        if request.seconds > 30:
            raise ValueError(f"seconds must be above 0 and at most 30, not {request.seconds:g}")
        samples = np.full(int(request.seconds * 32000), 0.1, dtype=np.float32)

        return MadeMusicResult(samples=samples, sample_rate=32000, score="X:1\nK:C\n" if request.has_score else "")


def test_a_music_request_comes_back_as_a_wav_of_the_length_asked_for_made_by_the_maker():
    maker = _StandInMusicMaker()
    server = _build_server(HostHandles(music_model_name_list=["ace-step-1.5", "magenta-realtime-2-small"], make_music=maker))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        wav_bytes = model_endpoint_client.send_json_for_bytes(endpoint=endpoint, path="audio/music",
                                                              body={"model": "magenta-realtime-2-small",
                                                                    "input": "slow orchestral space theme",
                                                                    "seconds": 2.5})
        default_bytes = model_endpoint_client.send_json_for_bytes(endpoint=endpoint, path="audio/music",
                                                                  body={"input": "calm piano", "seconds": 1})
    samples, rate = soundfile.read(io.BytesIO(wav_bytes))
    harness.check("`GET /v1/models` lists both music models as music makers",
                  [m["id"] for m in listed["data"] if m["kind"] == "music"] == ["ace-step-1.5", "magenta-realtime-2-small"],
                  str(listed))
    harness.check("the answer is a WAV of 2.5 seconds at 32,000 samples a second", rate == 32000 and len(samples) == 80000,
                  f"{rate} {len(samples)}")
    harness.check("the maker got the model the request named, the description and the length, and the first music model "
                  "when the request named none",
                  maker.call_list == [("magenta-realtime-2-small", "slow orchestral space theme", 2.5),
                                      ("ace-step-1.5", "calm piano", 1)], str(maker.call_list))
    harness.check("the request without a model is answered too", len(default_bytes) > 44, str(len(default_bytes)))


def test_the_music_route_refuses_no_description_no_length_a_length_too_long_an_unknown_and_a_missing_model():
    installed = _build_server(HostHandles(music_model_name_list=["ace-step-1.5"], make_music=_StandInMusicMaker()))
    with model_server_fakes.serving(installed):
        endpoint = _build_endpoint(installed)
        cases = [("no description", {"seconds": 5}, 400, "`input`"),
                 ("no length", {"input": "calm piano"}, 400, "`seconds`"),
                 ("a length too long", {"input": "calm piano", "seconds": 31}, 400, "at most 30"),
                 ("a model the server does not know", {"model": "musicgen-small", "input": "calm piano", "seconds": 5},
                  404, "'musicgen-small'")]
        refusal_list = [(name, status, wanted, _find_refusal(
            lambda body=body: model_endpoint_client.send_json_for_bytes(endpoint=endpoint, path="audio/music", body=body)))
            for name, body, status, wanted in cases]
    missing = _build_server(HostHandles(music_model_name_list=["ace-step-1.5"], make_music=_StandInMusicMaker(),
                                        missing_model_name_list=["ace-step-1.5"]))
    with model_server_fakes.serving(missing):
        missing_endpoint = _build_endpoint(missing)
        listed = model_endpoint_client.get_json(endpoint=missing_endpoint, path="models")
        refusal_list.append(("the model the machine lacks", 503, "mvs-sp setup-model-server", _find_refusal(
            lambda: model_endpoint_client.send_json_for_bytes(endpoint=missing_endpoint, path="audio/music",
                                                              body={"input": "calm piano", "seconds": 5}))))
    for name, status, wanted, refused in refusal_list:
        harness.check(f"{name} is HTTP {status} naming {wanted!r}", refused is not None and refused.status == status
                      and wanted in str(refused), str(refused))
    harness.check("the missing music maker is not listed", "ace-step-1.5" not in [m["id"] for m in listed["data"]],
                  str(listed))


SONG_BODY = {"model": "singer", "input": "fast punk rock", "seconds": 2, "lyrics": "[Verse]\nÜber den Zaun", "seed": 41, "score": True,
             "background": True}


def _build_song_server(maker: Callable[[MusicRequest], MadeMusicResult],
                       find_busy_reason: Callable[[str], str | None] | None = None) -> http_server.ModelServer:
    return _build_server(HostHandles(music_model_name_list=["singer"], make_music=maker, find_music_busy_reason=find_busy_reason))


def _wait_for_status(endpoint: ModelEndpointSpec,
                     job_id: str,
                     wanted_list: list[str]) -> dict:
    """Ask for the job until its status is one of `wanted_list` (a queued one also says why it waits), at most 10 seconds, and
    give me its last answer."""

    end = time.monotonic() + 10
    while True:
        job = model_endpoint_client.get_json(endpoint=endpoint, path=f"audio/music/{job_id}")
        is_reached = job["status"] in wanted_list and (job["status"] != "queued" or "waiting_for" in job)
        if is_reached or time.monotonic() > end:
            return job


def test_a_song_asked_for_in_the_background_is_a_job_that_keeps_its_song_and_its_score_until_it_is_deleted():
    maker = _StandInMusicMaker()
    server = _build_song_server(maker=maker)
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        created = model_endpoint_client.send_json(endpoint=endpoint, path="audio/music", body=SONG_BODY)
        job_path = f"audio/music/{created['id']}"
        finished = _wait_for_status(endpoint=endpoint, job_id=created["id"], wanted_list=["completed", "failed"])
        first_bytes = model_endpoint_client.get_bytes(endpoint=endpoint, path=f"{job_path}/content")
        second_bytes = model_endpoint_client.get_bytes(endpoint=endpoint, path=f"{job_path}/content")
        score = model_endpoint_client.get_bytes(endpoint=endpoint, path=f"{job_path}/score")
        deleted = _send_delete(server=server, path=f"/v1/{job_path}")
        after_delete = _find_refusal(lambda: model_endpoint_client.get_json(endpoint=endpoint, path=job_path))
    samples, rate = soundfile.read(io.BytesIO(first_bytes))
    harness.check("the answer is a job at once, and it ends completed", created["object"] == "audio.music"
                  and finished["status"] == "completed" and finished["has_score"] is True, str((created, finished)))
    harness.check("the song is a WAV as long as asked, and stays after it was fetched",
                  len(samples) == 2 * rate and first_bytes == second_bytes, str(len(samples)))
    harness.check("the score is the one the model wrote", score == b"X:1\nK:C\n", str(score))
    harness.check("the maker got the words, the seed and the wish for a score",
                  [(request.lyrics, request.seed, request.has_score) for request in maker.request_list]
                  == [("[Verse]\nÜber den Zaun", 41, True)], str(maker.request_list))
    harness.check("a deleted song is gone", deleted == (200, True) and after_delete is not None and after_delete.status == 404,
                  str((deleted, after_delete)))


def test_a_song_waits_while_its_graphics_card_is_in_use_and_holds_no_other_model_up():
    maker = _StandInMusicMaker()
    is_free = threading.Event()
    server = _build_song_server(maker=maker, find_busy_reason=lambda model: None if is_free.is_set() else "the graphics card is in use")
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        created = model_endpoint_client.send_json(endpoint=endpoint, path="audio/music", body=SONG_BODY)
        waiting = _wait_for_status(endpoint=endpoint, job_id=created["id"], wanted_list=["queued"])
        is_lock_free = server.model_lock.acquire(timeout=5)
        if is_lock_free:
            server.model_lock.release()
        call_count = len(maker.request_list)
        deleted = _send_delete(server=server, path=f"/v1/audio/music/{created['id']}")
        is_free.set()
        second = model_endpoint_client.send_json(endpoint=endpoint, path="audio/music", body=SONG_BODY)
        finished = _wait_for_status(endpoint=endpoint, job_id=second["id"], wanted_list=["completed", "failed"])
    harness.check("the job says why it waits", waiting["status"] == "queued"
                  and waiting.get("waiting_for") == "the graphics card is in use", str(waiting))
    harness.check("a waiting song leaves the server's other models free and starts nothing", is_lock_free and call_count == 0,
                  str((is_lock_free, call_count)))
    harness.check("a waiting song that is deleted never starts, and one asked for on a free card is made",
                  deleted == (200, True) and finished["status"] == "completed" and len(maker.request_list) == 1,
                  str((deleted, finished, len(maker.request_list))))


def test_a_song_that_fails_says_why_and_a_wrong_request_is_refused_before_it_becomes_a_job():
    server = _build_song_server(maker=_StandInMusicMaker())
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        created = model_endpoint_client.send_json(endpoint=endpoint, path="audio/music", body={**SONG_BODY, "seconds": 31})
        failed = _wait_for_status(endpoint=endpoint, job_id=created["id"], wanted_list=["completed", "failed"])
        no_song = _find_refusal(lambda: model_endpoint_client.get_bytes(endpoint=endpoint, path=f"audio/music/{created['id']}/content"))
        bad_seed = _find_refusal(lambda: model_endpoint_client.send_json(endpoint=endpoint, path="audio/music",
                                                                         body={**SONG_BODY, "seed": -1}))
    harness.check("the failed job holds the reason", failed["status"] == "failed" and "at most 30" in failed["error"]["message"], str(failed))
    harness.check("it has no song to fetch: HTTP 409", no_song is not None and no_song.status == 409, str(no_song))
    harness.check("a seed below 0 is HTTP 400", bad_seed is not None and bad_seed.status == 400 and "`seed`" in str(bad_seed), str(bad_seed))


def test_a_direct_song_request_on_a_card_in_use_is_http_503_card_busy():
    def refuse_music(request: MusicRequest) -> MadeMusicResult:
        raise GraphicsCardBusyError("the graphics card is in use: 1.0 GB of it are free")

    server = _build_song_server(maker=refuse_music)
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        refused = _find_refusal(lambda: model_endpoint_client.send_json_for_bytes(endpoint=endpoint, path="audio/music",
                                                                                  body={**SONG_BODY, "background": False}))
    harness.check("it is HTTP 503 with the reason", refused is not None and refused.status == 503 and "is in use" in str(refused), str(refused))


def test_a_music_model_this_machine_cannot_run_is_refused_with_the_reason_and_listed_as_not_available():
    reason_by_model = {"heartmula-3b": "needs an NVIDIA graphics card"}
    maker = _StandInMusicMaker()
    server = _build_server(HostHandles(music_model_name_list=["ace-step-1.5", "heartmula-3b"], make_music=maker,
                                       find_unavailable_reason=reason_by_model.get))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        refused = _find_refusal(lambda: model_endpoint_client.send_json_for_bytes(
            endpoint=endpoint, path="audio/music", body={"model": "heartmula-3b", "input": "calm piano", "seconds": 5}))
    entry_by_id = {entry["id"]: entry for entry in listed["data"]}
    harness.check("the model the machine cannot run is HTTP 503 `model_not_available` with the reason",
                  refused is not None and refused.status == 503 and "cannot run on this machine" in str(refused)
                  and "needs an NVIDIA graphics card" in str(refused), str(refused))
    harness.check("the maker was never called", maker.call_list == [], str(maker.call_list))
    harness.check("the list says it is not available, with the reason, and the other one is available",
                  entry_by_id["heartmula-3b"]["available"] is False
                  and entry_by_id["heartmula-3b"]["unavailable_reason"] == "needs an NVIDIA graphics card"
                  and entry_by_id["ace-step-1.5"]["available"] is True
                  and entry_by_id["ace-step-1.5"]["unavailable_reason"] is None, str(entry_by_id))


# ---------------------------------------------------------------- step 8: presenter


class _StandInClipMaker:
    """Writes a clip that holds the face's and the voice's bytes; keeps each call and whether a model lock was free."""

    def __init__(self,
                 failure: str = "") -> None:
        self.failure = failure
        self.call_list: list[tuple[str, str]] = []
        self.model_list: list[str] = []                       # the presenter model each call named
        self.prompt_list: list[str] = []                      # the words each call was given for what the face does

    def __call__(self,
                 model: str,
                 face_path: Path,
                 audio_path: Path,
                 clip_path: Path,
                 prompt: str) -> None:
        self.call_list.append((face_path.name, audio_path.name))
        self.model_list.append(model)
        self.prompt_list.append(prompt)
        if self.failure == "no clip":
            return
        if self.failure:
            raise RuntimeError(self.failure)
        clip_path.write_bytes(b"CLIP:" + face_path.read_bytes() + b"|" + audio_path.read_bytes())


def test_a_video_job_whose_model_fails_or_writes_no_clip_ends_failed_with_the_reason():
    face = MultipartFileSpec(file_name="face.png", content=b"F", media_type="image/png")
    voice = MultipartFileSpec(file_name="voice.wav", content=b"V", media_type="audio/wav")
    for failure, wanted in (("no GPU memory", "no GPU memory"), ("no clip", "without writing the clip")):
        server = _build_server(HostHandles(make_clip=_StandInClipMaker(failure=failure),
                                           presenter_model_name_list=[presenter_service.FLASHHEAD_MODEL]))
        with model_server_fakes.serving(server):
            endpoint = _build_endpoint(server)
            created = model_endpoint_client.send_multipart(endpoint=endpoint, path="videos", field_dict={},
                                                           file_dict={"input_reference": face, "audio": voice})
            finished = model_endpoint_client.get_json(endpoint=endpoint, path=f"videos/{created['id']}?wait=1")
        harness.check(f"{failure!r}: the job ends `failed` and says {wanted!r}",
                      finished["status"] == "failed" and wanted in str(finished), str(finished))


def test_the_video_job_is_made_while_the_model_lock_is_held_and_its_clip_is_fetched_once():
    lock_state_list: list[bool] = []

    class _LockedMaker(_StandInClipMaker):
        def __call__(self,
                     model: str,
                     face_path: Path,
                     audio_path: Path,
                     clip_path: Path,
                     prompt: str) -> None:
            lock_state_list.append(model_lock.locked())
            super().__call__(model, face_path, audio_path, clip_path, prompt)

    maker = _LockedMaker()
    server = _build_server(HostHandles(make_clip=maker, presenter_model_name_list=[presenter_service.FLASHHEAD_MODEL]))
    model_lock = server.model_lock
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        face = MultipartFileSpec(file_name="face.png", content=b"F", media_type="image/png")
        voice = MultipartFileSpec(file_name="voice.wav", content=b"V", media_type="audio/wav")
        created = model_endpoint_client.send_multipart(endpoint=endpoint, path="videos", field_dict={"model": "flashhead"},
                                                       file_dict={"input_reference": face, "audio": voice})
        finished = model_endpoint_client.get_json(endpoint=endpoint, path=f"videos/{created['id']}?wait=1")
        clip = model_endpoint_client.get_bytes(endpoint=endpoint, path=f"videos/{created['id']}/content")
        second_clip = model_endpoint_client.get_bytes(endpoint=endpoint, path=f"videos/{created['id']}/content")
        deleted = _send_delete(server=server, path=f"/v1/videos/{created['id']}")
        after_delete = _find_refusal(lambda: model_endpoint_client.get_bytes(endpoint=endpoint,
                                                                             path=f"videos/{created['id']}/content"))
        no_audio = _find_refusal(lambda: model_endpoint_client.send_multipart(
            endpoint=endpoint, path="videos", field_dict={"model": "flashhead"}, file_dict={"input_reference": face}))
        unknown = _find_refusal(lambda: model_endpoint_client.get_json(endpoint=endpoint, path="videos/video_nothing"))
    harness.check("the job answered at once with an id and, after the wait, `completed`",
                  created["object"] == "video" and finished["status"] == "completed", str((created, finished)))
    harness.check("the clip is the model's file", clip == b"CLIP:F|V", str(clip))
    harness.check("the model ran with the lock held", lock_state_list == [True], str(lock_state_list))
    harness.check("the clip stays after it was fetched, so a broken download loses nothing", second_clip == clip, str(second_clip))
    harness.check("a deleted job is gone", deleted == (200, True) and after_delete is not None and after_delete.status == 404,
                  str((deleted, after_delete)))
    harness.check("a request with no `audio` is HTTP 400 naming the part", no_audio is not None and no_audio.status == 400
                  and "'audio'" in str(no_audio), str(no_audio))
    harness.check("an unknown job is HTTP 404", unknown is not None and unknown.status == 404, str(unknown))


def test_a_presenter_this_machine_cannot_run_is_listed_not_available_and_a_video_request_for_it_is_refused_defect():
    # Defect: the server listed FlashHead as available on a Mac with no FlashHead folder in its settings, and POST /v1/videos
    # started a job that ended `failed` with "FlashHead-Lite is not at .".
    # Fix: the list says `available: false` with the reason, and POST /v1/videos answers HTTP 503 `model_not_available`
    # with the same reason, in the one error shape, without starting a job.
    reason = "FlashHead-Lite is not set up: name its folder in presenter.flashheadDir in playbook.local.json"
    maker = _StandInClipMaker()
    server = _build_server(HostHandles(make_clip=maker, presenter_model_name_list=[presenter_service.FLASHHEAD_MODEL],
                                       find_unavailable_reason={"flashhead": reason}.get))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        face = MultipartFileSpec(file_name="face.png", content=b"F", media_type="image/png")
        voice = MultipartFileSpec(file_name="voice.wav", content=b"V", media_type="audio/wav")
        refused = _find_refusal(lambda: model_endpoint_client.send_multipart(
            endpoint=endpoint, path="videos", field_dict={"model": "flashhead"},
            file_dict={"input_reference": face, "audio": voice}))
    entry = {model["id"]: model for model in listed["data"]}["flashhead"]
    harness.check("the list says FlashHead is not available, with the reason",
                  entry["available"] is False and entry["unavailable_reason"] == reason, str(entry))
    harness.check("the video request is HTTP 503 saying the model cannot run on this machine, with the reason",
                  refused is not None and refused.status == 503 and "cannot run on this machine" in str(refused)
                  and reason in str(refused), str(refused))
    harness.check("no job was started: the clip maker was never called", maker.call_list == [], str(maker.call_list))


def test_two_presenter_models_are_listed_and_a_video_request_runs_the_one_it_names():
    vidu = vidu_avatar_service.VIDU_AVATAR_MODEL.name
    maker = _StandInClipMaker()
    server = _build_server(HostHandles(make_clip=maker, presenter_model_name_list=["flashhead", vidu]))
    lacking = _build_server(HostHandles(make_clip=maker, presenter_model_name_list=["flashhead", vidu],
                                        missing_model_name_list=[vidu]))
    face = MultipartFileSpec(file_name="face.png", content=b"F", media_type="image/png")
    voice = MultipartFileSpec(file_name="voice.wav", content=b"V", media_type="audio/wav")
    with model_server_fakes.serving(server), model_server_fakes.serving(lacking):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        created = model_endpoint_client.send_multipart(endpoint=endpoint, path="videos", field_dict={"model": vidu},
                                                       file_dict={"input_reference": face, "audio": voice})
        finished = model_endpoint_client.get_json(endpoint=endpoint, path=f"videos/{created['id']}?wait=1")
        unnamed = model_endpoint_client.send_multipart(endpoint=endpoint, path="videos", field_dict={},
                                                       file_dict={"input_reference": face, "audio": voice})
        model_endpoint_client.get_json(endpoint=endpoint, path=f"videos/{unnamed['id']}?wait=1")
        unknown = _find_refusal(lambda: model_endpoint_client.send_multipart(
            endpoint=endpoint, path="videos", field_dict={"model": "hallo"}, file_dict={"input_reference": face,
                                                                                         "audio": voice}))
        not_installed = _find_refusal(lambda: model_endpoint_client.send_multipart(
            endpoint=_build_endpoint(lacking), path="videos", field_dict={"model": vidu},
            file_dict={"input_reference": face, "audio": voice}))
        lacking_listed = model_endpoint_client.get_json(endpoint=_build_endpoint(lacking), path="models")
    harness.check("both presenter models are listed as presenters",
                  [(item["id"], item["kind"]) for item in listed["data"]] == [("flashhead", "presenter"), (vidu, "presenter")],
                  str(listed["data"]))
    harness.check("the model a request names makes its clip, and its job says so",
                  maker.model_list[0] == vidu and created["model"] == vidu and finished["model"] == vidu,
                  str((maker.model_list, created, finished)))
    harness.check("a request that names no model is made by the first presenter model",
                  maker.model_list[1:] == ["flashhead"] and unnamed["model"] == "flashhead", str((maker.model_list, unnamed)))
    harness.check("a model the server does not serve is HTTP 404 naming the presenter models",
                  unknown is not None and unknown.status == 404 and vidu in str(unknown), str(unknown))
    harness.check("a model this machine has not installed is HTTP 503 naming the setup command, with no job started",
                  not_installed is not None and not_installed.status == 503 and "mvs-sp setup-model-server" in str(not_installed)
                  and maker.model_list.count(vidu) == 1, str(not_installed))
    harness.check("a presenter model not installed is left out of the list",
                  [item["id"] for item in lacking_listed["data"]] == ["flashhead"], str(lacking_listed["data"]))


def test_the_serve_models_command_asks_the_presenter_settings_whether_flashhead_can_run():
    saved = config.settings.presenter
    config.settings.presenter = saved.model_copy(update={"flashhead_dir": ""})
    try:
        reason = serve_models_command._find_unavailable_reason(model_id=presenter_service.FLASHHEAD_MODEL, backend="mlx")
    finally:
        config.settings.presenter = saved
    harness.check("a machine with no FlashHead folder in its settings gives the plain reason",
                  reason is not None and "presenter.flashheadDir" in reason, str(reason))


# ---------------------------------------------------------------- the list of models


def test_the_server_serves_and_lists_only_the_kinds_it_has_a_function_for():
    server = _build_server(HostHandles(speech_engine_name_list=["kokoro"], speak=lambda request: (np.zeros(10), 24000),
                                       transcribe=_StandInTranscriber(), transcription_model_name="whisper-small",
                                       picture_model_name_list=["klein"], draw_picture=_StandInPainter()))
    with model_server_fakes.serving(server):
        endpoint = _build_endpoint(server)
        listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
        no_videos = _find_refusal(lambda: model_endpoint_client.send_multipart(
            endpoint=endpoint, path="videos", field_dict={}, file_dict={}))
        no_edits = _find_refusal(lambda: model_endpoint_client.send_multipart(
            endpoint=endpoint, path="images/variations", field_dict={}, file_dict={}))
    harness.check("the list names each served model by its kind",
                  [(model["id"], model["kind"]) for model in listed["data"]]
                  == [("kokoro", "speech"), ("whisper-small", "transcription"), ("klein", "image")], str(listed))
    harness.check("a kind with no function has no route", no_videos is not None and no_videos.status == 404
                  and no_edits is not None and no_edits.status == 404, str((no_videos, no_edits)))


def test_every_kind_the_serve_models_command_serves_is_listed_with_its_model():
    handles = serve_models_command.build_host_handles(device=CPU, missing_model_list=[])
    harness.check("the command serves voices, voice-to-text, pictures, background removal and clips",
                  handles.speak is not None and handles.transcribe is not None and handles.draw_picture is not None
                  and handles.remove_background is not None and handles.make_clip is not None, str(handles)[:200])
    harness.check("its background removal is BEN3", handles.background_removal_model_name == "ben3",
                  handles.background_removal_model_name)
    harness.check("on macOS it points with Molmo 3; elsewhere, where MLX does not run, it has no points route",
                  (handles.find_points is not None and handles.pointing_model_name == "molmo3")
                  if sys.platform == "darwin" else handles.find_points is None, handles.pointing_model_name)
    harness.check("on macOS it draws SVGs with Unlimited SVG; elsewhere it has no SVG route",
                  (handles.draw_svg is not None and handles.svg_drawing_model_name == "unlimited-svg")
                  if sys.platform == "darwin" else handles.draw_svg is None, handles.svg_drawing_model_name)
    harness.check("it makes music with Stable Audio 3 small-music first and offers the other five music models",
                  handles.make_music is not None
                  and handles.music_model_name_list == [spec.name for spec in music_generation_service.MUSIC_MODEL_LIST]
                  and handles.music_model_name_list[0] == "stable-audio-3-small-music", str(handles.music_model_name_list))
    harness.check("the clip is the program's function that runs on this machine",
                  handles.make_clip is presenter_service.make_clip_here, str(handles.make_clip))
    harness.check("it makes clips with FlashHead first and offers Vidu S3 Avatar",
                  handles.presenter_model_name_list == ["flashhead", vidu_avatar_service.VIDU_AVATAR_MODEL.name],
                  str(handles.presenter_model_name_list))
    vidu_reason = serve_models_command._find_unavailable_reason(model_id=vidu_avatar_service.VIDU_AVATAR_MODEL.name,
                                                                backend="cuda")
    harness.check("whether Vidu S3 Avatar can run is asked of its own settings",
                  vidu_reason == vidu_avatar_service.find_unavailable_reason(), str(vidu_reason))
    harness.check("the picture models it lists are image models of the program",
                  set(handles.picture_model_name_list) <= {spec.name for spec in image_generation_service.MODEL_LIST},
                  str(handles.picture_model_name_list))


def test_a_server_without_huggingface_hub_lists_no_picture_model_and_still_starts():
    # a voice-only machine (skill mode's `least` or `voice` setup) has no huggingface_hub: `mvs-sp serve-models` stopped
    # with ModuleNotFoundError before serving its voices
    hidden = sys.modules.get("huggingface_hub", None)
    sys.modules["huggingface_hub"] = None                     # makes `import huggingface_hub` raise ModuleNotFoundError
    try:
        names = image_generation_service.list_installed_model_names()
        missing_model_list = server_model_service.list_missing_models(model_list=server_model_service.list_server_models())
        handles = serve_models_command.build_host_handles(device=CPU, missing_model_list=missing_model_list)
    finally:
        if hidden is None:
            del sys.modules["huggingface_hub"]
        else:
            sys.modules["huggingface_hub"] = hidden
    harness.check("no picture model is listed", names == frozenset(), str(names))
    harness.check("the server still serves its voices", handles.speak is not None and handles.picture_model_name_list == [],
                  str(handles.picture_model_name_list))


