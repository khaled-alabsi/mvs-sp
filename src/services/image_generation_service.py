"""Draw a picture from words, and from reference pictures, with the image model the request names, on this machine. The
models are listed in `image-models.json`; each one draws through diffusers, mflux or Ideogram's own package. Those packages
(torch, diffusers, huggingface_hub) are imported when the first picture comes, so the server starts without them."""

from __future__ import annotations

import dataclasses
import importlib
import io
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

import config  # first: it points the Hugging Face cache at the repository's models folder
from models.image_generation_errors import PictureNotMadeError
from models.ideogram_draw_request import IdeogramDrawRequest
from models.image_model_spec import ImageModelSpec
from models.picture_request import PictureRequest
from services import ideogram_image_service
from services import image_model_catalogue_service
from services import memory_release_service
from services import models_folder_service

__all__ = ["CATALOGUE", "MODEL_LIST", "find_build_repository", "find_model", "is_drawn_on_processor", "is_image_model_loaded", "keep_image_model",
           "list_installed_model_names", "load_image_model", "release_image_model", "synthesize_picture"]

SEED = 7                                         # the same words make the same picture
MFLUX_TIMEOUT_S = 600                            # one mflux picture took 44 s (Iris-3B) to 262 s (Ming-Image)
PROCESSOR_TIMEOUT_S = 1700                       # 512 x 512 took 493 s on a Ryzen 9 6900HX; a proxy before the server waits 1800 s
PROCESSOR_REFERENCE_PX = 640                     # the longer side the reference picture had in that drawing
SIZE_STEP_PX = 16                                # klein draws in squares of 16 pixels

CATALOGUE = image_model_catalogue_service.load_catalogue()     # every listed model, the best quality first
MODEL_LIST = image_model_catalogue_service.select_allowed_models(catalogue=CATALOGUE,
                                                                 allowed_names=config.settings.image.models)

_loaded: dict[tuple[str, str], object] = {}      # the pipelines held, by (model name, device): one, unless some are pinned
_pinned_name_set: set[str] = set()               # the models a person asked to keep in memory beside another


def find_model(name: str) -> ImageModelSpec:
    """Give me the listed model of this name; KeyError naming the listed ones when there is none."""

    for spec in MODEL_LIST:
        if spec.name == name:
            return spec

    raise KeyError(f"no image model `{name}` is listed and allowed (listed: {', '.join(s.name for s in MODEL_LIST)})")


def _find_mflux_command(spec: ImageModelSpec) -> Path:
    return Path(sys.executable).parent / spec.mflux_command


def find_build_repository(spec: ImageModelSpec,
                          platform_name: str = sys.platform) -> str:
    """Give me the Hugging Face repository of the build a machine of `platform_name` loads: a Mac loads `repository`, any
    other machine `cuda_repository` when the model lists one."""

    if spec.cuda_repository and platform_name != "darwin":
        return spec.cuda_repository

    return spec.repository


def is_drawn_on_processor(spec: ImageModelSpec) -> bool:
    """Does this computer draw with the model on its processor, through stable-diffusion.cpp?"""

    return bool(config.settings.image.processor_program and spec.processor_files)


def _is_model_installed(spec: ImageModelSpec) -> bool:
    if is_drawn_on_processor(spec=spec):
        return all((config.MODELS_DIR / name).is_file() for name in spec.processor_files)

    # a server without huggingface_hub (a machine set up for voices only) holds no image model, and still serves its voices
    try:
        importlib.import_module("huggingface_hub")
    except ModuleNotFoundError:
        return False

    if spec.runner == "mflux" and not _find_mflux_command(spec=spec).is_file():
        return False                              # mflux itself is not installed in this Python

    # in no models folder: `mvs-sp setup-model-server` fetches it
    return models_folder_service.is_snapshot_on_disk(repository=find_build_repository(spec=spec),
                                                     file_patterns=spec.file_patterns)


def _find_weights_dir(spec: ImageModelSpec) -> str:
    """Give me the folder of the weights of the model's build in the models folders; never downloads."""

    return str(models_folder_service.find_snapshot_dir(repository=find_build_repository(spec=spec),
                                                       file_patterns=spec.file_patterns))


def list_installed_model_names() -> frozenset[str]:
    """Give me the names of the allowed image models this machine holds on disk: what `mvs-sp serve-models` lists at
    `GET /models`."""

    return frozenset(spec.name for spec in MODEL_LIST if _is_model_installed(spec))


def is_image_model_loaded(name: str) -> bool:
    """Is a pipeline of the image model `name` in memory?"""

    return any(held_name == name for held_name, _ in _loaded)


def keep_image_model(name: str) -> None:
    """Pin the image model `name`: loading another model frees the models that are not pinned, never this one."""

    _pinned_name_set.add(name)


def release_image_model(name: str | None = None) -> None:
    """Free the memory the image model `name` holds, or that of every image model when no name is given, and forget their
    pins."""

    held_key_list = [key for key in _loaded if name is None or key[0] == name]
    for key in held_key_list:
        del _loaded[key]
    if name is None:
        _pinned_name_set.clear()
    else:
        _pinned_name_set.discard(name)
    if held_key_list:
        memory_release_service.release_unused_memory()


def _release_unpinned_image_models() -> None:
    """Free the memory of every image model that is not pinned: one image model at a time unless the person asked to keep
    more."""

    for key in [key for key in _loaded if key[0] not in _pinned_name_set]:
        del _loaded[key]
        memory_release_service.release_unused_memory()


def load_image_model(name: str,
                     device: str) -> None:
    """Load the image model `name` into memory on `device` now, so its next picture starts at once; a model that draws
    in a process of its own has nothing to load."""

    spec = find_model(name=name)
    if spec.runner != "mflux" and not is_drawn_on_processor(spec=spec):
        _load_pipeline(spec=spec, device=device)


def find_dtype_name(spec: ImageModelSpec,
                    device: str) -> str:
    """Give me the name of the torch number format a diffusers model loads in on `device`."""

    if device == "cpu":
        return "float32"                          # the processor has no fast 16-bit arithmetic

    return spec.gpu_dtype


def _load_pipeline(spec: ImageModelSpec,
                   device: str):
    if (spec.name, device) in _loaded:
        return _loaded[(spec.name, device)]
    _release_unpinned_image_models()              # one image model at a time, but the ones kept stay
    if spec.runner == "ideogram":                 # Ideogram's own package loads its weights from the folder, not diffusers
        pipeline = ideogram_image_service.load_pipeline(weights_dir=_find_weights_dir(spec=spec), device=device)
        _loaded[(spec.name, device)] = pipeline

        return pipeline
    # imported here, against the rule of imports at the top: torch and diffusers take seconds to import, and every
    # run and test that never makes a picture imports this module
    torch = importlib.import_module("torch")
    diffusers = importlib.import_module("diffusers")
    transformers = importlib.import_module("transformers")
    # their loading bars and notes filled the console with a dozen lines per model; the make: line says what happens
    for library in (diffusers, transformers):
        library.utils.logging.set_verbosity_error()
        library.utils.logging.disable_progress_bar()
    if spec.extra_module:
        importlib.import_module(spec.extra_module)
    dtype = getattr(torch, find_dtype_name(spec=spec, device=device))
    cache_dir = models_folder_service.find_hub_cache_dir(repository=spec.repository, file_patterns=spec.file_patterns)
    pipeline = getattr(diffusers, spec.pipeline_class).from_pretrained(spec.repository,
                                                                       cache_dir=cache_dir,
                                                                       dtype=dtype,
                                                                       local_files_only=True)
    if hasattr(pipeline, "safety_checker"):
        pipeline.safety_checker = None
    pipeline.to(device)
    pipeline.set_progress_bar_config(disable=True)
    _loaded[(spec.name, device)] = pipeline

    return pipeline


def _draw_with_mflux(spec: ImageModelSpec,
                     prompt: str,
                     width_px: int,
                     height_px: int,
                     seed: int = SEED) -> Image.Image:
    """Give me one picture of `width_px` by `height_px` drawn by the model's mflux command, in a process of its own on
    Apple's GPU."""

    _release_unpinned_image_models()              # one image model at a time: a held diffusers pipeline goes first
    # mflux reads its weights from the folder HF_HUB_CACHE names: the models folder that holds this model
    cache_dir = models_folder_service.find_hub_cache_dir(repository=spec.repository, file_patterns=spec.file_patterns)
    mflux_environment = {**os.environ, "HF_HUB_CACHE": str(cache_dir)}
    with tempfile.TemporaryDirectory() as work_folder:
        output_path = Path(work_folder) / "picture.png"
        finished = subprocess.run([str(_find_mflux_command(spec=spec)),
                                   "--model", spec.repository,
                                   "--base-model", spec.mflux_base_model,
                                   "--prompt", prompt,
                                   "--width", str(width_px),
                                   "--height", str(height_px),
                                   "--steps", str(spec.steps),
                                   "--seed", str(seed),
                                   "--no-exif",
                                   "--output", str(output_path)],
                                  capture_output=True,
                                  text=True,
                                  env=mflux_environment,
                                  timeout=MFLUX_TIMEOUT_S)
        if finished.returncode != 0 or not output_path.is_file():
            last_line = (finished.stderr or finished.stdout).strip().splitlines()[-1:] or ["no output"]
            raise PictureNotMadeError(detail=f"{spec.mflux_command} ended with code {finished.returncode}: "
                                             f"{last_line[0]}",
                                      fix="check that mflux and the model are installed (`mvs-sp setup-model-server`)")
        picture = Image.open(output_path)
        picture.load()

    return picture


def _draw_on_processor(spec: ImageModelSpec,
                       prompt: str,
                       width_px: int,
                       height_px: int,
                       seed: int,
                       reference_picture_list: list[Image.Image]) -> Image.Image:
    """Give me one picture of `width_px` by `height_px` drawn by stable-diffusion.cpp on the processor. It is drawn with its longer side at
    the model's own size at most, and enlarged to the asked size: each doubling of the side takes four times as long."""

    program = Path(config.settings.image.processor_program)
    drawing_file, text_file, decoder_file = (str(config.MODELS_DIR / name) for name in spec.processor_files)
    scale = min(1.0, spec.side_px / max(width_px, height_px))
    drawn_width_px, drawn_height_px = (max(SIZE_STEP_PX, round(side * scale / SIZE_STEP_PX) * SIZE_STEP_PX) for side in (width_px, height_px))
    with tempfile.TemporaryDirectory() as work_folder:
        output_path = Path(work_folder) / "picture.png"
        command = [str(program), "--diffusion-model", drawing_file, "--llm", text_file, "--vae", decoder_file, "-p", prompt,
                   "--steps", str(spec.steps), "--cfg-scale", str(spec.guidance), "-W", str(drawn_width_px), "-H", str(drawn_height_px),
                   "--seed", str(seed), "-t", str(max(1, (os.cpu_count() or 2) // 2)), "-o", str(output_path)]
        for number, reference_picture in enumerate(reference_picture_list, start=1):
            reference_path = Path(work_folder) / f"reference-{number}.png"
            small_picture = reference_picture.copy()
            small_picture.thumbnail((PROCESSOR_REFERENCE_PX, PROCESSOR_REFERENCE_PX))
            small_picture.save(reference_path)
            command += ["-r", str(reference_path)]
        environment = {**os.environ, "LD_LIBRARY_PATH": str(program.parent)}       # its libraries lie beside it
        finished = subprocess.run(command, capture_output=True, text=True, env=environment, timeout=PROCESSOR_TIMEOUT_S)
        if finished.returncode != 0 or not output_path.is_file():
            last_line = (finished.stderr or finished.stdout).strip().splitlines()[-1:] or ["no output"]
            raise PictureNotMadeError(detail=f"{program.name} ended with code {finished.returncode}: {last_line[0]}",
                                      fix="check `image.processorProgram` and the model's three files (README.md, \"Run it in a container\")")
        picture = Image.open(output_path).convert("RGB")

    return picture if picture.size == (width_px, height_px) else picture.resize((width_px, height_px), Image.Resampling.LANCZOS)


def synthesize_picture(request: PictureRequest,
                       device: str) -> Image.Image:
    """Give me the picture a request asks for. The request's own width, height, seed, steps and guidance replace the
    model's; an edit that names no size is drawn at the first reference picture's size by a model that keeps it (Ideogram),
    and a request that names none at the model's own square."""

    spec = find_model(name=request.model)
    # an edit with no size of a model that keeps the first picture's size (Ideogram) is drawn at that size
    is_following_reference = bool(spec.follows_reference_size and request.reference_list and request.width_px is None)
    spec = dataclasses.replace(spec,
                               steps=request.steps or spec.steps,
                               guidance=spec.guidance if request.guidance is None else request.guidance)

    return _draw_picture(spec=spec, device=device, prompt=request.prompt, width_px=request.width_px,
                         height_px=request.height_px, seed=SEED if request.seed is None else request.seed,
                         reference_list=request.reference_list, is_following_reference=is_following_reference)


def _open_reference_list(reference_list: tuple[bytes, ...]) -> list[Image.Image]:
    """Give me each reference picture as an RGB picture; ValueError naming the one that is no picture."""

    picture_list = []
    for number, content in enumerate(reference_list, start=1):
        try:
            picture_list.append(Image.open(io.BytesIO(content)).convert("RGB"))
        except (OSError, Image.DecompressionBombError) as unreadable:
            raise ValueError(f"reference picture {number} is no picture this server can open: {unreadable}") from None

    return picture_list


def _draw_picture(spec: ImageModelSpec,
                  device: str,
                  prompt: str,
                  width_px: int | None = None,
                  height_px: int | None = None,
                  seed: int = SEED,
                  reference_list: tuple[bytes, ...] = (),
                  is_following_reference: bool = False) -> Image.Image:
    """Give me one picture of `width_px` by `height_px` for the prompt, or of the model's own square when they are None,
    the same every time for the same words and pictures, or with `is_following_reference` one the size of the first
    reference picture. With reference pictures, the model keeps the person, thing or look they show (only a model whose
    `can_take_reference_picture` is true is given them)."""

    # the model's own square when no size is asked
    width_px = spec.side_px if width_px is None else width_px
    height_px = spec.side_px if height_px is None else height_px
    if reference_list and (spec.runner == "mflux" or not spec.can_take_reference_picture):
        raise ValueError(f"{spec.name!r} draws from words only and takes no reference pictures")
    if spec.runner == "mflux":
        return _draw_with_mflux(spec=spec, prompt=prompt, width_px=width_px, height_px=height_px, seed=seed)
    reference_picture_list = _open_reference_list(reference_list=reference_list)
    if is_drawn_on_processor(spec=spec):
        return _draw_on_processor(spec=spec, prompt=prompt, width_px=width_px, height_px=height_px, seed=seed,
                                  reference_picture_list=reference_picture_list)
    pipeline = _load_pipeline(spec=spec, device=device)
    if spec.runner == "ideogram":
        request = IdeogramDrawRequest(prompt=prompt, seed=seed, steps=spec.steps,
                                      width_px=None if is_following_reference else width_px,
                                      height_px=None if is_following_reference else height_px,
                                      reference_picture_list=reference_picture_list)
        return ideogram_image_service.draw_picture(pipeline=pipeline, request=request)
    torch = importlib.import_module("torch")
    generator = torch.Generator(device="cpu").manual_seed(seed)
    reference_argument_dict = {"image": reference_picture_list} if reference_picture_list else {}
    result = pipeline(prompt=prompt,
                      width=width_px,
                      height=height_px,
                      num_inference_steps=spec.steps,
                      guidance_scale=spec.guidance,
                      generator=generator,
                      **reference_argument_dict)

    return result.images[0]


