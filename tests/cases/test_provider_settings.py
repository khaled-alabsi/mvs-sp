"""How the settings are read (the default file, this machine's file, the environment), and the client that calls a server by
URL: a failed request names the URL and the HTTP status."""

from __future__ import annotations

import os

from support import harness
from support import model_server_fakes

import config
from models.model_endpoint import ModelEndpointSpec
from models.model_endpoint import MultipartFileSpec
from models.model_endpoint_errors import ModelEndpointError
from services import model_endpoint_client

def _build_endpoint(url: str,
                    api_key_env: str = "") -> ModelEndpointSpec:
    return ModelEndpointSpec(base_url=url, api_key_env=api_key_env, timeout_s=10)


def test_a_setting_comes_from_a_file_or_the_environment_and_a_misspelled_key_is_refused():
    from_file = config.Settings(**{"modelServer": {"idleMinutes": 5}, "modelsDir": "/models"})
    harness.check("the keys of a settings file are camelCase",
                  (from_file.model_server.idle_minutes, from_file.models_dir) == (5, "/models"), str(from_file.model_server))
    os.environ["PB_MODEL_SERVER__IDLE_MINUTES"] = "7"
    try:
        from_environment = config.Settings()
    finally:
        del os.environ["PB_MODEL_SERVER__IDLE_MINUTES"]
    harness.check("the environment sets the same setting", from_environment.model_server.idle_minutes == 7,
                  str(from_environment.model_server))
    for entries, wanted in (({"modelServer": {"idleMinuts": 5}}, "idleMinuts"), ({"modelDir": "/models"}, "modelDir")):
        try:
            config.Settings(**entries)
            harness.check(f"{wanted} is refused", False, "it was accepted")
        except ValueError as refused:
            harness.check(f"{wanted} is refused by its name", wanted in str(refused), str(refused)[:200])


def test_this_machines_file_is_read_on_top_of_the_default_file_key_by_key_and_notes_are_left_out(tmp_path):
    default_file, local_file = tmp_path / "default.json", tmp_path / "local.json"
    default_file.write_text('{"_comment": "a note", "music": {"aceStep": {"directory": "/a", "python": "/p"}}}', encoding="utf-8")
    local_file.write_text('{"music": {"_comment": "a note", "aceStep": {"directory": "/b"}}}', encoding="utf-8")
    merged = config.read_settings_files(default_file=default_file, local_file=local_file)
    harness.check("the local file replaces the one key it gives", merged == {"music": {"aceStep": {"directory": "/b", "python": "/p"}}},
                  str(merged))
    alone = config.read_settings_files(default_file=default_file, local_file=tmp_path / "missing.json")
    harness.check("a machine with no file of its own runs on the default", alone["music"]["aceStep"]["directory"] == "/a", str(alone))


def test_the_client_sends_json_with_the_key_and_reads_the_answer():
    server = model_server_fakes.build_json_server(status=200, answer={"object": "list", "data": [{"id": "kokoro"}]})
    os.environ["MVS_TEST_KEY"] = "secret-1"
    try:
        with model_server_fakes.serving(server):
            endpoint = _build_endpoint(url=server.build_url(), api_key_env="MVS_TEST_KEY")
            listed = model_endpoint_client.get_json(endpoint=endpoint, path="models")
            posted = model_endpoint_client.send_json(endpoint=endpoint, path="chat/completions", body={"model": "m"})
    finally:
        del os.environ["MVS_TEST_KEY"]
    get_request, post_request = server.request_list
    harness.check("a GET asks the path under the base URL", (get_request.method, get_request.path) == ("GET", "/v1/models"),
                  str((get_request.method, get_request.path)))
    harness.check("the key of the named variable is sent as a Bearer token",
                  get_request.header_dict.get("Authorization") == "Bearer secret-1", str(get_request.header_dict))
    harness.check("a POST carries the JSON body", post_request.body == b'{"model": "m"}'
                  and post_request.header_dict.get("Content-Type") == "application/json", str(post_request.body))
    harness.check("the answer is read as an object", listed["data"][0]["id"] == "kokoro" and posted == listed, str(listed))


def test_the_client_sends_a_multipart_request_with_fields_and_a_file():
    server = model_server_fakes.build_json_server(status=200, answer={"text": "hello"})
    with model_server_fakes.serving(server):
        answer = model_endpoint_client.send_multipart(
            endpoint=_build_endpoint(url=server.build_url()), path="audio/transcriptions",
            field_dict={"model": "whisper"},
            file_dict={"file": MultipartFileSpec(file_name="a.wav", content=b"RIFFxx", media_type="audio/wav")})
    request = server.request_list[0]
    content_type = request.header_dict.get("Content-Type", "")
    harness.check("the request is multipart with a boundary", content_type.startswith("multipart/form-data; boundary="),
                  content_type)
    harness.check("the body holds the field and the file under their names",
                  b'name="model"\r\n\r\nwhisper' in request.body
                  and b'name="file"; filename="a.wav"' in request.body and b"RIFFxx" in request.body,
                  str(request.body))
    harness.check("the JSON answer is returned", answer == {"text": "hello"}, str(answer))


def test_a_refusal_names_the_url_and_the_status_and_an_absent_server_names_the_url():
    server = model_server_fakes.build_json_server(status=503, answer={"error": {"message": "model is loading"}})
    with model_server_fakes.serving(server):
        url = server.build_url()
        try:
            model_endpoint_client.send_json(endpoint=_build_endpoint(url=url), path="audio/speech", body={})
            harness.check("an HTTP 503 raises", False, "it was accepted")
        except ModelEndpointError as refused:
            harness.check("the error holds the URL, the status 503 and the server's own message",
                          refused.url == f"{url}/audio/speech" and refused.status == 503
                          and "model is loading" in str(refused) and f"{url}/audio/speech" in str(refused), str(refused))
    try:
        model_endpoint_client.get_json(endpoint=_build_endpoint(url=url), path="models")
        harness.check("a server that is gone raises", False, "it answered")
    except ModelEndpointError as unreachable:
        harness.check("a server that is gone is named by its URL, with no status",
                      unreachable.status is None and f"{url}/models" in str(unreachable), str(unreachable))
    try:
        model_endpoint_client.get_json(endpoint=_build_endpoint(url=url, api_key_env="MVS_NO_SUCH_KEY"), path="models")
        harness.check("a key variable that is not set raises", False, "it was sent")
    except ModelEndpointError as no_key:
        harness.check("a key variable that is not set is named", "MVS_NO_SUCH_KEY" in str(no_key), str(no_key))
    not_json = model_server_fakes.StandInServer(status=200, content_type="text/html", body=b"<html>proxy</html>")
    with model_server_fakes.serving(not_json):
        try:
            model_endpoint_client.get_json(endpoint=_build_endpoint(url=not_json.build_url()), path="models")
            harness.check("an answer that is not JSON raises", False, "it was read")
        except ModelEndpointError as refused:
            harness.check("an answer that is not JSON says so", "not JSON" in str(refused), str(refused))
