"""The image models are read from `image-models.json` with what each can draw; a machine keeps the ones its settings
allow; an mflux model draws through its own command.
No test loads an image model: the mflux command is a small script that writes a picture."""

import json
import stat
import sys
import tempfile
from pathlib import Path

from support import harness

from models.image_generation_errors import PictureNotMadeError
from services import image_generation_service
from services import image_model_catalogue_service

CATALOGUE = image_model_catalogue_service.load_catalogue()
# writes a 64 x 64 red PNG to the path after --output, as an mflux command writes its picture
FAKE_MFLUX_SCRIPT = f"""#!{sys.executable}
import sys
from PIL import Image
Image.new("RGB", (64, 64), "red").save(sys.argv[sys.argv.index("--output") + 1])
"""
FAILING_MFLUX_SCRIPT = f"""#!{sys.executable}
import sys
print("model not found", file=sys.stderr)
sys.exit(3)
"""


def _write_catalogue(entry_list: list[dict]) -> Path:
    path = Path(tempfile.mkdtemp()) / "image-models.json"
    path.write_text(json.dumps({"models": entry_list}), encoding="utf-8")

    return path


def _write_command(script: str) -> Path:
    path = Path(tempfile.mkdtemp()) / "fake-mflux"
    path.write_text(script, encoding="utf-8")
    path.chmod(path.stat().st_mode | stat.S_IXUSR)

    return path


def _find_listed_entry(name: str) -> dict:
    listed = json.loads(image_model_catalogue_service.CATALOGUE_FILE.read_text(encoding="utf-8"))["models"]

    return next(entry for entry in listed if entry["name"] == name)


def test_the_model_list_file_reads_into_models_best_first():
    harness.check("the file lists Z-Image, Iris-3B, klein, SDXS and Ideogram, the best quality first",
                  [spec.name for spec in CATALOGUE] == ["zimage", "iris", "klein", "sdxs", "ideogram"],
                  str([s.name for s in CATALOGUE]))
    iris = next(spec for spec in CATALOGUE if spec.name == "iris")
    klein = next(spec for spec in CATALOGUE if spec.name == "klein")
    harness.check("Iris-3B runs through mflux at 1024 px, words only",
                  (iris.runner, iris.mflux_command, iris.side_px, iris.can_take_reference_picture)
                  == ("mflux", "mflux-generate-iris", 1024, False), str(iris))
    harness.check("klein runs through diffusers and takes a reference picture",
                  (klein.runner, klein.pipeline_class, klein.can_take_reference_picture)
                  == ("diffusers", "Flux2KleinPipeline", True), str(klein))


def test_a_wrong_model_entry_is_refused_by_name():
    iris_entry = _find_listed_entry(name="iris")
    misspelled_entry = {**iris_entry, "sidePixels": 512}
    no_command_entry = {key: value for key, value in iris_entry.items() if key != "mfluxCommand"}
    unknown_draws_entry = {**iris_entry, "draws": ["diagram"]}
    for entry, expected in ((misspelled_entry, "sidePixels"), (no_command_entry, "mfluxCommand"),
                            (unknown_draws_entry, "draws")):
        try:
            image_model_catalogue_service.load_catalogue(path=_write_catalogue(entry_list=[entry]))
            harness.check(f"an entry with a wrong {expected} is refused", False)
        except ValueError as error:
            harness.check(f"an entry with a wrong {expected} is refused naming it",
                          expected in str(error) and "iris" in str(error), str(error))
    try:
        image_model_catalogue_service.load_catalogue(path=_write_catalogue(entry_list=[iris_entry, iris_entry]))
        harness.check("a model listed twice is refused", False)
    except ValueError as error:
        harness.check("a model listed twice is refused naming it", "iris" in str(error), str(error))


def test_settings_keep_only_the_named_models():
    select = image_model_catalogue_service.select_allowed_models
    harness.check("no names keep every listed model", select(catalogue=CATALOGUE, allowed_names=[]) == CATALOGUE)
    harness.check("named models are kept in quality order, the rest dropped",
                  [spec.name for spec in select(catalogue=CATALOGUE, allowed_names=["sdxs", "iris"])]
                  == ["iris", "sdxs"])
    try:
        select(catalogue=CATALOGUE, allowed_names=["sdxl"])
        harness.check("a name the file does not list is refused", False)
    except ValueError as error:
        harness.check("a name the file does not list is refused naming it and the listed ones",
                      "sdxl" in str(error) and "klein" in str(error), str(error))


def test_an_mflux_model_draws_through_its_command(monkeypatch, tmp_path):
    if sys.platform != "darwin":
        return                                  # mflux runs on Apple's MLX only, and the fake command is a `#!` script
    # the command is a stand-in that reads no weights, so the test needs no model on this computer
    monkeypatch.setattr(image_generation_service.models_folder_service, "find_hub_cache_dir", lambda **_: tmp_path)
    iris = image_generation_service.find_model(name="iris")
    working = image_model_catalogue_service._build_spec(
        entry={**_find_listed_entry(name="iris"), "mfluxCommand": str(_write_command(script=FAKE_MFLUX_SCRIPT))})
    picture = image_generation_service._draw_picture(spec=working, device="mps", prompt="a red ball")
    harness.check("the command's picture comes back", picture.size == (64, 64) and picture.getpixel((0, 0))[:3]
                  == (255, 0, 0), str(picture.size))
    failing = image_model_catalogue_service._build_spec(
        entry={**_find_listed_entry(name="iris"), "mfluxCommand": str(_write_command(script=FAILING_MFLUX_SCRIPT))})
    try:
        image_generation_service._draw_picture(spec=failing, device="mps", prompt="a red ball")
        harness.check("a failing command is refused", False)
    except PictureNotMadeError as error:
        harness.check("a failing command is refused with its exit code and last line",
                      "code 3" in error.detail and "model not found" in error.detail, error.detail)
    harness.check("the listed Iris-3B is drawn at its own size", iris.side_px == 1024)
