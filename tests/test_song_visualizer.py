"""Song Visualizer through the server: a client sends a song and an effect to `POST /v1/videos` and fetches the video. The drawing
itself is a stand-in here, so no browser starts."""

from __future__ import annotations

import contextlib
import json
import re
import shutil
import subprocess
import threading
import urllib.error
import urllib.request
from pathlib import Path

import pytest

import config
from model_server import http_server
from model_server.host_handles import HostHandles
from models import song_effect_facts
from models.host_device import HostDeviceSpec
from models.song_video_request import SongVideoLook
from models.song_video_request import SongVideoRequest
from models.video_generation_errors import VideoNotMadeError
from services import model_facts_service
from services import song_visualizer_service

NAME = song_visualizer_service.SONG_VISUALIZER_NAME
BOUNDARY = "test-boundary"


class _StandInDrawer:
    """Writes a video that holds the song's bytes; keeps what it was asked for."""

    def __init__(self) -> None:
        self.request_list: list[SongVideoRequest] = []

    def __call__(self,
                 request: SongVideoRequest,
                 clip_path: Path) -> None:
        self.request_list.append(request)
        clip_path.write_bytes(b"VIDEO:" + request.song_path.read_bytes())


def _build_server(drawer: _StandInDrawer,
                  unavailable_reason: str | None = None) -> http_server.ModelServer:
    handles = HostHandles(song_video_model_name=NAME,
                          parse_song_video=song_visualizer_service.parse_song_video_request,
                          make_song_video=drawer,
                          describe_model=model_facts_service.describe_model,
                          find_unavailable_reason=lambda model: unavailable_reason)
    device = HostDeviceSpec(backend="cpu", torch_device="cpu")

    return http_server.build_model_server(host="127.0.0.1", port=0, handles=handles, device=device)


@contextlib.contextmanager
def _serve(server: http_server.ModelServer):
    server.log = lambda line: None
    thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01})
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_address[1]}/v1"
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def _fetch(url: str,
           body: bytes | None = None) -> tuple[int, bytes]:
    header_dict = {"Content-Type": f"multipart/form-data; boundary={BOUNDARY}"} if body is not None else {}
    request = urllib.request.Request(url, data=body, headers=header_dict)
    try:
        with urllib.request.urlopen(request, timeout=10) as answer:
            return answer.status, answer.read()
    except urllib.error.HTTPError as refused:
        return refused.code, refused.read()


def _build_form(field_dict: dict[str, str],
                song: bytes | None = b"SONG") -> bytes:
    part_list = [f'--{BOUNDARY}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode()
                 for name, value in field_dict.items()]
    if song is not None:
        head = (f'--{BOUNDARY}\r\nContent-Disposition: form-data; name="audio"; filename="song.flac"\r\n'
                f'Content-Type: audio/flac\r\n\r\n')
        part_list.append(head.encode() + song + b"\r\n")

    return b"".join(part_list) + f"--{BOUNDARY}--\r\n".encode()


def test_a_song_and_an_effect_give_the_songs_video():
    drawer = _StandInDrawer()
    with _serve(_build_server(drawer)) as url:
        form = _build_form({"model": NAME, "effect": "reactor", "size": "1080x1920", "smear": "4", "seed": "3"})
        status, created = _fetch(f"{url}/videos", form)
        job = json.loads(created)
        _, ended = _fetch(f"{url}/videos/{job['id']}?wait=1")
        _, video = _fetch(f"{url}/videos/{job['id']}/content")
    assert (status, job["model"], job["size"]) == (200, NAME, "1080x1920")
    assert json.loads(ended)["status"] == "completed"
    assert video == b"VIDEO:SONG"
    asked = drawer.request_list[0]
    assert (asked.effect_list, asked.width, asked.height, asked.smear, asked.seed) == (("reactor",), 1080, 1920, 4, 3)


def test_a_request_with_only_a_song_and_an_effect_draws_a_wide_video():
    drawer = _StandInDrawer()
    with _serve(_build_server(drawer)) as url:
        _, created = _fetch(f"{url}/videos", _build_form({"model": NAME, "effect": "city"}))
        _fetch(f"{url}/videos/{json.loads(created)['id']}?wait=1")
    asked = drawer.request_list[0]
    assert (asked.width, asked.height, asked.smear, asked.seed) == (1920, 1080, 1, 1)
    assert (asked.part_seconds, asked.part_start, asked.tempo, asked.look) == (None, None, None, SongVideoLook())


def test_a_request_names_several_effects_a_part_the_tempo_and_the_look():
    drawer = _StandInDrawer()
    with _serve(_build_server(drawer)) as url:
        form = _build_form({"model": NAME, "effect": "ferroskin, geodes", "size": "540x960", "seconds": "10", "start": "42.5", "tempo": "174",
                            "hue": "-40", "saturation": "1.3", "contrast": "1.1", "brightness": "-0.05", "grain": "8"})
        status, created = _fetch(f"{url}/videos", form)
        _fetch(f"{url}/videos/{json.loads(created)['id']}?wait=1")
    asked = drawer.request_list[0]
    assert status == 200
    assert (asked.effect_list, asked.width, asked.height) == (("ferroskin", "geodes"), 540, 960)
    assert (asked.part_seconds, asked.part_start, asked.tempo) == (10, 42.5, 174)
    assert asked.look == SongVideoLook(hue=-40, saturation=1.3, contrast=1.1, brightness=-0.05, grain=8)


def _draw_with_stand_in_programs(monkeypatch: pytest.MonkeyPatch,
                                 tmp_path: Path,
                                 request: SongVideoRequest,
                                 feature_dict: dict) -> list[list[str]]:
    """Give me the two commands a drawing starts, where the reading of the song writes `feature_dict`."""

    command_list = []

    def run_program(command: list[str],
                    step: str) -> None:
        command_list.append(command)
        if step == "reading the song":
            Path(command[3]).write_text(json.dumps(feature_dict), encoding="utf-8")

    monkeypatch.setattr(song_visualizer_service, "_run_program", run_program)
    monkeypatch.setattr(song_visualizer_service, "find_unavailable_reason", lambda: None)
    song_visualizer_service.make_song_video(request=request, clip_path=tmp_path / "clip.mp4")

    return command_list


def _read_option(command: list[str],
                 name: str) -> str | None:
    return command[command.index(name) + 1] if name in command else None


def _build_song_of(second_level_list: list[float]) -> dict:
    """Give me what the reading of a song writes, for a song that is as loud in each second as the list says."""

    return {"fps": 10, "seconds": len(second_level_list), "loudness": [level for level in second_level_list for _ in range(10)]}


def test_a_whole_plain_video_is_drawn_with_no_part_no_look_and_no_tempo(monkeypatch: pytest.MonkeyPatch, tmp_path: Path):
    request = SongVideoRequest(effect_list=("ferroskin",), width=1920, height=1080, seed=1, smear=1, song_path=tmp_path / "song.wav")
    read_command, draw_command = _draw_with_stand_in_programs(monkeypatch, tmp_path, request, _build_song_of([0.5] * 60))
    assert "--tempo" not in read_command
    assert _read_option(draw_command, "--scenes") == "ferroskin"
    assert not {"--part", "--look", "--card"} & set(draw_command)


def test_a_part_with_no_start_is_the_loudest_one(monkeypatch: pytest.MonkeyPatch, tmp_path: Path):
    request = SongVideoRequest(effect_list=("ferroskin", "geodes"), width=960, height=540, seed=1, smear=1, part_seconds=10, tempo=174,
                               look=SongVideoLook(hue=30, grain=6), song_path=tmp_path / "song.wav")
    song = _build_song_of([0.2] * 20 + [0.9] * 10 + [0.4] * 30)
    monkeypatch.setattr(config.settings.song_video, "card", "RTX 3060")
    read_command, draw_command = _draw_with_stand_in_programs(monkeypatch, tmp_path, request, song)
    assert _read_option(read_command, "--tempo") == "174"
    assert _read_option(draw_command, "--scenes") == "ferroskin,geodes"
    assert _read_option(draw_command, "--part") == "20.0-30.0"
    assert _read_option(draw_command, "--look") == "hue=h=30:s=1,noise=alls=6:allf=t"
    assert _read_option(draw_command, "--card") == "RTX 3060"


def test_a_part_of_a_tall_video_ends_before_the_video_does(monkeypatch: pytest.MonkeyPatch, tmp_path: Path):
    request = SongVideoRequest(effect_list=("ferroskin",), width=1080, height=1920, seed=1, smear=1, part_seconds=10, song_path=tmp_path / "song.wav")
    song = _build_song_of([0.2] * 175 + [0.9] * 25)
    _, draw_command = _draw_with_stand_in_programs(monkeypatch, tmp_path, request, song)
    assert _read_option(draw_command, "--part") == "169.5-179.5"
    # the renderer cuts a tall video at the same second
    renderer = (config.PLAYBOOK_ROOT / "song_visualizer" / "render_visualizer.mjs").read_text(encoding="utf-8")
    assert f"const SHORT_MOST_S = {song_visualizer_service.SHORT_MOST_S};" in renderer


def test_a_part_as_long_as_the_song_is_the_whole_song_and_one_behind_its_end_is_refused(monkeypatch: pytest.MonkeyPatch, tmp_path: Path):
    whole = SongVideoRequest(effect_list=("city",), width=1920, height=1080, seed=1, smear=1, part_seconds=60, song_path=tmp_path / "song.wav")
    _, draw_command = _draw_with_stand_in_programs(monkeypatch, tmp_path, whole, _build_song_of([0.5] * 40))
    assert "--part" not in draw_command

    late = SongVideoRequest(effect_list=("city",), width=1920, height=1080, seed=1, smear=1, part_seconds=10, part_start=35, song_path=tmp_path / "song.wav")
    with pytest.raises(VideoNotMadeError, match="the song is 40 s long"):
        _draw_with_stand_in_programs(monkeypatch, tmp_path, late, _build_song_of([0.5] * 40))


def test_the_record_says_which_effects_fit_any_song():
    fact_dict = song_visualizer_service.describe_song_visualizer()["details"]["effect_facts"]
    assert fact_dict["ferroskin"] == {"fits_any_song": True, "why_not": "", "seed_changes_it": True}
    assert set(fact_dict) <= set(dict(song_visualizer_service.EFFECT_LIST))


def test_every_dive_said_to_fit_any_song_takes_its_timing_from_the_song():
    # the shared scene reads every time from the song; a dive with a picture file or a second of its own would not fit another song
    for name in song_effect_facts.DIVE_NAME_LIST:
        scene = (config.PLAYBOOK_ROOT / "song_visualizer" / "scenes" / f"{name}.js").read_text(encoding="utf-8")
        assert 'from "../kit/foldworld-scene.js"' in scene, f"{name} is not built on the shared dive"
        assert not re.search(r"assets/|\bt\s*[<>]=?\s*\d{2,}", scene), f"{name} holds a picture file or a fixed second"


def test_a_song_video_is_drawn_while_a_model_runs():
    drawer = _StandInDrawer()
    server = _build_server(drawer)
    with _serve(server) as url, server.model_lock:
        _, created = _fetch(f"{url}/videos", _build_form({"model": NAME, "effect": "ship"}))
        _, ended = _fetch(f"{url}/videos/{json.loads(created)['id']}?wait=1")
    assert json.loads(ended)["status"] == "completed"


def test_a_wrong_request_is_refused_with_what_is_wrong_and_draws_nothing():
    drawer = _StandInDrawer()
    case_list = [({"effect": "no-such-effect"}, b"SONG", "there is no effect 'no-such-effect'"),
                 ({}, b"SONG", "there is no effect ''"),
                 ({"effect": "city"}, None, "'audio'"),
                 ({"effect": "city", "size": "800x600"}, b"SONG", "1920x1080"),
                 ({"effect": "city", "smear": "0"}, b"SONG", "`smear`"),
                 ({"effect": "city", "seed": "x"}, b"SONG", "`seed`"),
                 ({"effect": "city,no-such-effect"}, b"SONG", "there is no effect 'no-such-effect'"),
                 ({"effect": "city", "seconds": "0"}, b"SONG", "`seconds`"),
                 ({"effect": "city", "seconds": "nan"}, b"SONG", "`seconds`"),
                 ({"effect": "city", "start": "20"}, b"SONG", "`start` needs `seconds`"),
                 ({"effect": "city", "tempo": "5"}, b"SONG", "`tempo`"),
                 ({"effect": "city", "hue": "200"}, b"SONG", "`hue`"),
                 ({"effect": "city", "grain": "much"}, b"SONG", "`grain`")]
    with _serve(_build_server(drawer)) as url:
        answer_list = [_fetch(f"{url}/videos", _build_form({"model": NAME, **fields}, song=song)) for fields, song, _ in case_list]
    for (status, body), (_, _, words) in zip(answer_list, case_list):
        assert status == 400
        assert words in json.loads(body)["error"]["message"]
    assert drawer.request_list == []


def test_a_computer_that_cannot_draw_says_why():
    with _serve(_build_server(_StandInDrawer(), unavailable_reason="Node.js is not installed")) as url:
        status, body = _fetch(f"{url}/videos", _build_form({"model": NAME, "effect": "city"}))
        _, listed = _fetch(f"{url}/models")
    assert status == 503
    assert "Node.js is not installed" in json.loads(body)["error"]["message"]
    assert json.loads(listed)["data"][0]["unavailable_reason"] == "Node.js is not installed"


def test_the_model_list_names_song_visualizer_and_its_record_names_every_effect():
    with _serve(_build_server(_StandInDrawer())) as url:
        _, listed = _fetch(f"{url}/models")
        _, record = _fetch(f"{url}/models/{NAME}")
    assert [(entry["id"], entry["kind"]) for entry in json.loads(listed)["data"]] == [(NAME, "song-video")]
    assert json.loads(record)["details"]["effects"] == dict(song_visualizer_service.EFFECT_LIST)


def test_every_effect_the_server_offers_is_a_scene_of_the_page_and_none_is_left_out():
    page = (config.PLAYBOOK_ROOT / "song_visualizer" / "visualizer_page.html").read_text(encoding="utf-8")
    builders = re.search(r"const BUILDERS = \{(.*?)\};", page, re.DOTALL)[1]
    assert sorted(re.findall(r"(\w+): build", builders)) == sorted(dict(song_visualizer_service.EFFECT_LIST))


def test_every_glow_is_laid_on_after_bad_pixels_are_repaired_defect():
    # Defect: on a Windows graphics card the graveyard's video turned wholly black for up to 3.5 seconds, many times, where one pixel's
    # sum had no value and the glow spread it over the whole picture.
    # Fix: every stage with a glow repairs such pixels first, before the glow reads the picture.
    stage_list = [file for file in sorted((config.PLAYBOOK_ROOT / "song_visualizer").rglob("*.js")) if "new UnrealBloomPass(" in file.read_text(encoding="utf-8")]
    assert stage_list, "no stage with a glow was found"
    for file in stage_list:
        pass_list = re.findall(r"composer\.addPass\((.*)\);", file.read_text(encoding="utf-8"))
        assert "new ShaderPass(REPAIR)" in pass_list, f"{file.name} lays its glow on bad pixels"
        assert pass_list.index("new ShaderPass(REPAIR)") < pass_list.index("bloom"), f"{file.name} repairs after the glow"


def _find_missing_sheets(table_path: Path) -> list[str]:
    effect = table_path.name.removesuffix("-scenes.js")
    scene_dict = json.loads(table_path.read_text(encoding="utf-8").split("SCENE_DICT = ")[1].rstrip(";\n"))
    sheet_list = [f"{effect}-{name}-{number}.webp" for name, scene in scene_dict.items() for number in range(scene["sheets"])]

    return [sheet for sheet in sheet_list if not (config.PLAYBOOK_ROOT / "song_visualizer" / "assets" / sheet).exists()]


def test_every_filmed_scene_a_design_names_has_its_pictures_defect(tmp_path: Path):
    # Defect: the full drawing of a dancing video failed at once, since its table still named a dance whose pictures had been replaced.
    # Fix: the table names only scenes that are there, and this check reads every table.
    table_list = sorted((config.PLAYBOOK_ROOT / "song_visualizer" / "kit").glob("*-scenes.js"))
    assert table_list, "no table of filmed scenes was found"
    # a new design is drawn with another film's dances until its own are filmed: its table says so in its first line, and those pictures are on one machine alone
    table_list = [table_path for table_path in table_list if not table_path.read_text(encoding="utf-8").startswith("// STAND-INS")]
    assert [sheet for table_path in table_list for sheet in _find_missing_sheets(table_path)] == []

    broken_table = tmp_path / "clapcrowd-scenes.js"
    broken_table.write_text('export const SCENE_DICT = {\n  "gone": {"sheets": 2}\n};\n', encoding="utf-8")
    assert _find_missing_sheets(broken_table) == ["clapcrowd-gone-0.webp", "clapcrowd-gone-1.webp"]


def _run_in_node(script: str) -> object:
    finished = subprocess.run(args=["node", "--input-type=module", "-e", script],
                              capture_output=True,
                              text=True,
                              check=True,
                              cwd=config.PLAYBOOK_ROOT / "song_visualizer" / "kit")

    return json.loads(finished.stdout)


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_drawing_never_goes_on_with_pictures_of_other_files_defect(tmp_path: Path):
    # Defect: a file that several worlds share was mended, and the drawing went on after its old half, since only the world's own files counted.
    # Fix: the folder of finished pieces is named after every file the world loads and after its own pictures.
    text_dict = {"scenes/wood.js": 'import {buildPlant} from "../kit/plants.js";', "kit/plants.js": 'import * as THREE from "three";\nimport {mix} from "./song.js";',
                 "kit/song.js": "// one", "kit/other.js": "// one", "assets/wood-fern-0.webp": "leaf", "assets/lake-0.webp": "water"}
    for name, text in text_dict.items():
        (tmp_path / name).parent.mkdir(exist_ok=True)
        (tmp_path / name).write_text(text, encoding="utf-8")

    def _describe() -> str:
        return _run_in_node(f"""
            import {{describeDrawnFiles}} from "../loaded_files.mjs";
            process.stdout.write(JSON.stringify(await describeDrawnFiles({json.dumps(str(tmp_path))}, ["wood"])));""")

    first = _describe()
    for name, is_drawn_from in {"kit/other.js": False, "assets/lake-0.webp": False, "kit/song.js": True, "assets/wood-fern-0.webp": True, "scenes/wood.js": True}.items():
        (tmp_path / name).write_text(text_dict[name] + " // two", encoding="utf-8")
        assert (_describe() != first) is is_drawn_from, name
        (tmp_path / name).write_text(text_dict[name], encoding="utf-8")


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_scene_that_arrives_while_the_page_loads_is_the_one_drawn_defect(tmp_path: Path):
    # Defect: a finished video of an hour's drawing showed a scene as it was before its change, which arrived in the seconds the drawing started.
    # Fix: the page is loaded once more when a file of the scene changed while it was loading.
    result = _run_in_node(f"""
        import {{mkdir, readFile, writeFile}} from "node:fs/promises";
        import {{describeDrawnFiles, startWithSteadyFiles}} from "../loaded_files.mjs";
        console.log = () => {{}};
        const folder = {json.dumps(str(tmp_path))}, scene = `${{folder}}/scenes/wood.js`;
        for (const name of ["scenes", "assets"]) await mkdir(`${{folder}}/${{name}}`);
        await writeFile(scene, "// old");
        let loads = 0;
        const load = async () => {{
          const text = await readFile(scene, "utf8");
          if (loads++ === 0) await writeFile(scene, "// new");
          return text;
        }};
        const describe = () => describeDrawnFiles(folder, ["wood"]);
        const drawn = await startWithSteadyFiles(describe, load);
        const message = await startWithSteadyFiles(describe, () => writeFile(scene, `// ${{loads++}}`), 3).catch((error) => error.message);
        const loadsInAll = loads;
        await startWithSteadyFiles(describe, load);
        process.stdout.write(JSON.stringify({{drawn, message, loadsOfSteady: loads - loadsInAll}}));""")
    assert result == {"drawn": "// new", "message": "the files of this scene change all the time", "loadsOfSteady": 1}


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_runner_gets_faster_on_the_beat_where_the_song_does_defect():
    # Defect: a song went from slow to fast and its runner kept the same steps, since a clip went on by one beat on every beat, quiet or loud.
    # Fix: the film finds the song's fast beats, and a clip with `paces` goes on slower on the others; a step still lands on a beat.
    fast_list = _run_in_node("""
        import {Song} from "./song.js";
        // 40 beats of half a second: 16 quiet ones with one loud hit among them, then 24 loud ones with one short gap and a part whose every second beat is soft
        const isLoud = (beat) => (beat >= 16 && ![20, 27, 29, 31, 33].includes(beat)) || beat === 7, frames = 200;
        const level = (frame) => (isLoud(Math.floor(frame / 5)) ? 0.8 : 0.2);
        const list = Array.from({length: frames}, (_, frame) => level(frame));
        const song = new Song({fps: 10, frames, seconds: 20, loudness: list, intensity: list, bands: list.map((value) => Array(64).fill(value)), parts: [{t: 0, level: 0.5}],
                               beats: Array.from({length: 40}, (_, beat) => beat / 2), kicks: [], snares: [], tempo: 120});
        console.log(JSON.stringify(song.findFastBeats()));""")
    assert fast_list == [False] * 16 + [True] * 24

    count_list = _run_in_node("""
        import {countPacedBeats} from "./song.js";
        const fastList = [false, false, false, true, true, true, true];
        console.log(JSON.stringify([0, 1, 2, 3, 3.5, 4, 5, 6].map((beats) => countPacedBeats(fastList, 0, beats, [0.5, 1]))));""")
    # the song gets fast on beat 3, in the middle of a step: that step ends first, on beat 4, and each later one lands on a beat
    assert [entry["count"] for entry in count_list] == [0, 0.5, 1, 1.5, 1.75, 2, 3, 4]
    assert [entry["pace"] for entry in count_list] == [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1]


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_filmed_runner_has_one_face_in_a_smeared_frame_defect():
    # Defect: every second or third frame of a filmed run showed two faces laid over each other, since the moments that are smeared into one frame
    # each took another picture of the clip.
    # Fix: every moment of a frame knows the time the frame begins, and the clip's picture is taken by that time.
    page_text = (config.PLAYBOOK_ROOT / "song_visualizer" / "visualizer_page.html").read_text(encoding="utf-8")
    visualizer_text = re.search(r"(window\.visualizer = \{.*?\n\};)", page_text, re.DOTALL)[1]
    moment_list = _run_in_node(f"""
        const momentList = [], FLASH_S = 1, blend = {{canvas: {{style: {{}}}}, drawImage() {{}}}}, renderer = {{}}, window = {{}};
        const document = {{getElementById: () => ({{style: {{}}}})}}, song = {{at: () => ({{}})}}, shotList = [{{t: 0, scene: "run"}}];
        const sceneDict = {{run: {{draw: (t, now) => momentList.push([t, now.frameTime])}}}};
        {visualizer_text}
        window.visualizer.drawSmeared(2, 0.5, 2);
        window.visualizer.draw(3);
        console.log(JSON.stringify(momentList));""")
    assert moment_list == [[2, 2], [2.25, 2], [3, 3]]

    beat_list = _run_in_node("""
        import {findBeatShare} from "./song.js";
        console.log(JSON.stringify([0, 0.25, 0.5, 1.4].map((t) => findBeatShare([0, 0.5, 1], t))));""")
    assert beat_list == [0, 0.5, 1, 3]
    film_text = (config.PLAYBOOK_ROOT / "song_visualizer" / "kit" / "sportfilm-film.js").read_text(encoding="utf-8")
    assert "passed = findBeatShare(beatList, filmTime) - fromBeat" in film_text, "the clip's picture is not taken by the frame's own time"


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_pictures_drawn_without_the_graphics_card_never_reach_the_video_defect():
    # Defect: a drawing that was paused lost its graphics card, and the finished video showed 9 black and 15 white pictures and no name at its end.
    # Fix: the newest pictures are held back; when the card was lost they are thrown away and drawn again on a page started anew.
    result = _run_in_node("""
        import {drawHeldPictures} from "../held_pictures.mjs";
        console.log = () => {};
        // the page draws black from frame 50 on, and says only at frame 59 that the card is gone
        let isWhole = true, starts = 0;
        const sentList = [], drawnList = [];
        await drawHeldPictures({from: 10, to: 100,
          drawPicture: async (frame) => {
            drawnList.push(frame);
            if (frame === 50 && !starts) isWhole = false;
            return isWhole ? `right ${frame}` : `black ${frame}`;
          },
          isCardLost: async () => !isWhole && drawnList.at(-1) >= 59,
          startAgain: async () => { isWhole = true; starts += 1; },
          send: async (picture, frame) => sentList.push([picture, frame])});
        // a card that is lost at every picture ends the drawing with an error, never in a loop without an end
        const message = await drawHeldPictures({from: 0, to: 5, drawPicture: async () => "", isCardLost: async () => true, startAgain: async () => {}, send: async () => {}}).catch((error) => error.message);
        process.stdout.write(JSON.stringify({sentList, starts, message}));""")
    assert result["sentList"] == [[f"right {frame}", frame] for frame in range(10, 100)]
    assert result["starts"] == 1
    assert result["message"] == "the graphics card was lost 6 times"


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_song_of_one_loudness_is_fast_throughout():
    fast_list = _run_in_node("""
        import {Song} from "./song.js";
        const frames = 200, list = Array.from({length: frames}, (_, frame) => 0.7 + 0.02 * (Math.floor(frame / 5) % 2));
        const song = new Song({fps: 10, frames, seconds: 20, loudness: list, intensity: list, bands: list.map((value) => Array(64).fill(value)), parts: [{t: 0, level: 0.7}],
                               beats: Array.from({length: 40}, (_, beat) => beat / 2), kicks: [], snares: [], tempo: 120});
        console.log(JSON.stringify(song.findFastBeats()));""")
    assert fast_list == [True] * 40


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_clip_played_once_is_sharp_when_its_film_asks_for_it_defect():
    # Defect: a film's `isSoft: false` was laid beside `play`, where nothing reads it, so a slow run still showed two leg positions over each other.
    # Fix: `showOnce` lays the film's word into `play`; a film that says nothing gets the soft picture.
    soft_list = _run_in_node("""
        import {showOnce} from "./sportfilm-shots.js";
        console.log(JSON.stringify([showOnce("clip", 0, 2, {isSoft: false}), showOnce("clip", 0, 2, {shake: 0.1}), showOnce("clip", 0, 2)].map((shot) => shot.play.isSoft)));""")
    assert soft_list == [False, True, True]


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_filmed_bud_opens_once_and_stays_open():
    plants_path = config.PLAYBOOK_ROOT / "song_visualizer" / "kit" / "living-plants.js"
    plants_text = plants_path.read_text(encoding="utf-8").replace('import {buildDancer} from "./dancing-dancer.js";', "const buildDancer = null;")
    opening_list, swaying_list = _run_in_node(plants_text + """
        const showSeconds = (spot) => Array.from({length: 40}, (_, second) => findPlantSecond(spot, second));
        console.log(JSON.stringify([showSeconds({from: 0.1, to: 4.9, comes: 10, opens: 8}), showSeconds({from: 0.1, to: 4.9, long: 8})]));""")
    assert opening_list[:11] == [0.1] * 11
    assert opening_list == sorted(opening_list)
    assert opening_list[18:] == [4.9] * 22
    assert swaying_list != sorted(swaying_list)


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_the_camera_comes_near_a_dancer_in_both_shapes_defect():
    # Defect: the dancer and the flowers round her stood small in the lower half of a wide picture, and under a high empty sky in a tall one.
    # Fix: the eye and its aim go towards her together until she takes her share of the height, with the wider lens of a tall picture counted in; a view
    # from above and one of a far thing stay.
    wide, tall, above, away = _run_in_node("""
        import {comeNear} from "./dance-distance.js";
        const point = (x, y, z) => ({x, y, z, clone() { return point(this.x, this.y, this.z); }, set(...to) { [this.x, this.y, this.z] = to; }});
        const show = (eye, aim, isTall = false) => { const view = comeNear({eye: point(...eye), aim: point(...aim), fov: 50}, {isTall}); return [view.eye, view.aim].flatMap(({x, y, z}) => [x, y, z]); };
        console.log(JSON.stringify([show([0, 4, 30], [0, 6, 0]), show([0, 4, 30], [0, 6, 0], true), show([0, 16, 24], [0, 1, 0]), show([0, 4, 30], [18, 6, 0])]));""")
    assert wide[2] == pytest.approx(7.5 / (2 * 0.43 * 0.4663), abs=0.01)
    assert (wide[4] - wide[1]) / (wide[5] - wide[2]) == pytest.approx((6 - 4) / (0 - 30))
    # the lens of a tall picture sees 1.45 times as much: 72.5 degrees
    assert tall[2] == pytest.approx(7.5 / (2 * 0.33 * 0.7332), abs=0.01)
    assert above == [0, 16, 24, 0, 1, 0]
    assert away == [0, 4, 30, 18, 6, 0]


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_each_lamp_of_a_place_burns_whole_with_its_own_sound_defect():
    # Defect: the light of the song lay in straight stripes over a swimming pool, so a stripe's edge cut lamps into a lit half and a dark one.
    # Fix: a point on a lamp takes all its light from that lamp, whose one sound lights it whole or leaves it dark.
    lamps_path = config.PLAYBOOK_ROOT / "song_visualizer" / "kit" / "sportfilm-lamps.js"
    lamps_text = lamps_path.read_text(encoding="utf-8").replace('import * as THREE from "three";', "const THREE = {DataTexture: class { constructor(light) { this.light = light; } }};")
    loud_list, silent_list = _run_in_node(lamps_text + """
        // each lamp is as wide as two sounds; the third sound, the one of the first lamp's middle, is the only loud one
        const lampList = [[0.35, 0.5, 0.05, 0.08], [0.6, 0.5, 0.05, 0.08]];
        const {picture, show} = buildLampLight(lampList, {seats: [0, 1]});
        show([0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
        const listLights = ([x, y, halfWide, halfHigh]) => {
          const lightSet = new Set();
          for (let point = 0; point < WIDE * HIGH; point++) {
            const across = ((point % WIDE) + 0.5) / WIDE, up = (Math.floor(point / WIDE) + 0.5) / HIGH;
            if (Math.hypot((across - x) / halfWide, (up - y) / halfHigh) <= 1) lightSet.add(picture.light[point * 4]);
          }
          return [...lightSet];
        };
        console.log(JSON.stringify(lampList.map(listLights)));""")
    assert loud_list == [255]
    assert silent_list == [0]


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_long_dance_reaches_each_strong_point_on_its_beat():
    dancer_path = config.PLAYBOOK_ROOT / "song_visualizer" / "kit" / "dancing-dancer.js"
    dancer_text = dancer_path.read_text(encoding="utf-8").replace('import * as THREE from "three";', "")
    second_list, seam = _run_in_node(dancer_text + """
        const solo = {from: 1, to: 9, beats: 16, onBeat: [[4, 2.5], [8, 5]]};
        console.log(JSON.stringify([[0, 2, 4, 6, 8, 12].map((beat) => findMoveTime(solo, beat)), findMoveStep(solo, 15.99).seam]));""")
    assert second_list == [1, 1.75, 2.5, 3.75, 5, 7]
    assert seam == 0, "the end of a dance that is shown once dissolves into its beginning"


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_dancer_who_steps_to_the_camera_keeps_her_shoes_on_the_floor_defect():
    # Defect: at the end of a 15 s dance her boots were sunk in the sand up to the ankles, since one height of the shoes stood for the whole clip.
    # Fix: the clip's record holds that height at every half second, and she is set on the floor by the one of this moment.
    dancer_path = config.PLAYBOOK_ROOT / "song_visualizer" / "kit" / "dancing-dancer.js"
    dancer_text = dancer_path.read_text(encoding="utf-8").replace('import * as THREE from "three";', "")
    measured_list, single, own = _run_in_node(dancer_text + """
        const {foot} = findMoveSize({}, {tall: 0.7, foot: 0.09, feet: [0.1, 0.08, 0.04]});
        console.log(JSON.stringify([[0, 0.25, 0.5, 1, 9].map((second) => findFoot(foot, second)), findFoot(findMoveSize({}, {foot: 0.09}).foot, 1),
                                    findFoot(findMoveSize({foot: 0.02}, {feet: [0.1]}).foot, 1)]));""")
    assert measured_list == pytest.approx([0.1, 0.09, 0.08, 0.04, 0.04])
    assert single == 0.09, "a clip packed before stands as it stood"
    assert own == 0.02, "a move that names its own height keeps it"


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_sport_film_names_the_shots_whose_picture_is_not_packed_defect():
    # Defect: a boxer's film was drawn whole with 14 black shots, since her three still pictures were never packed and nothing said so.
    # Fix: the film names each shot whose picture or moving scene it does not have, and is not drawn.
    kit_path = config.PLAYBOOK_ROOT / "song_visualizer" / "kit" / "sportfilm-film.js"
    function_text = re.search(r"export (function findMissingPictures.*?\n\})", kit_path.read_text(encoding="utf-8"), re.DOTALL)[1]
    shots = """{hero: {place: "photo", lit: "lights"}, guard: {place: "gone"}, away: {place: "photo", tallPlace: "tall-photo"}, jump: {scene: "clip", tallScene: "tall-clip"}, run: {place: "photo", poseList: [{name: "stride"}]}}"""
    packed = """{placeDict: {photo: 1, lights: 1}, bodyDict: {}, movingDict: {clip: 1}}"""
    finished = subprocess.run(args=["node", "-e", f"{function_text}\nconsole.log(JSON.stringify(findMissingPictures({shots}, {packed})))"],
                              capture_output=True,
                              text=True,
                              check=True)
    assert json.loads(finished.stdout) == ["guard: gone is not packed", "away: tall-photo is not packed", "jump: tall-clip is not packed", "run: stride is not packed"]
    build_text = kit_path.read_text(encoding="utf-8").split("export function buildFilm(")[1]
    assert build_text.index("if (missingList.length) throw") < build_text.index("buildStage("), "the film starts to draw before it looks for its pictures"
