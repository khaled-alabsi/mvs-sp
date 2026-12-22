"""Builds the body and the armour of the `hero` effect from MakeHuman's free human (CC0), and writes `assets/hero-*`.

Run it only to change the figure; the effect reads what it wrote. The folder holds MakeHuman's `base.obj`, its targets,
`default.mhskel`, `default_weights.mhw`, the hair `short04` and the skin `young_lightskinned_male_diffuse.png`:

    python song_visualizer/build_hero_body.py <folder with MakeHuman's files>

He stands at the origin, looks to -z, and is HEIGHT units tall. Every part is one triangle mesh with a place in the texture,
the weights of his bones, what it is made of (`KINDS`) and how far it is from the edge of its plate.
"""
import argparse
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance

HEIGHT = 1.9
REACH = 2.2                           # the largest number a stored place can hold; his hair stands higher than HEIGHT
TARGETS = ("caucasian-male-young", "universal-male-young-maxmuscle-averageweight", "male-young-maxmuscle-averageweight-idealproportions")
BODY_POINTS = 13380
HEAD_CROP = (0.63, 0.165, 1.0, 0.87)  # the part of the skin's picture that shows the head: left, top, right, bottom
KINDS = ("suit", "armour", "leather", "gold", "skin", "mask", "lens", "hair")
MIDDLE_BONES = ("hips", "spine", "chest", "neck", "head")
SIDE_BONES = ("clav", "shoulder", "arm", "fore", "hand", "thigh", "leg", "shin", "foot")
BONES = MIDDLE_BONES + tuple(f"{name}{half}" for half in "RL" for name in SIDE_BONES)
JOINTS = {"hips": "root", "spine": "spine04", "chest": "spine02", "neck": "neck01", "head": "head", "clav": "clavicle", "shoulder": "upperarm01", "arm": "upperarm01",
          "fore": "lowerarm01", "hand": "wrist", "thigh": "upperleg01", "leg": "upperleg01", "shin": "lowerleg01", "foot": "foot"}
# Which of his bones each bone of MakeHuman becomes. `shoulder` and `thigh` turn half as far as the limb, so the joint keeps its width
BONE_SHARES = {"root": {"hips": 1}, "spine05": {"hips": 1}, "pelvis": {"hips": 1}, "spine04": {"spine": 1}, "spine03": {"spine": 1}, "spine02": {"chest": 1}, "spine01": {"chest": 1},
               "breast": {"chest": 1}, "neck01": {"neck": 1}, "neck02": {"neck": 1}, "neck03": {"neck": 0.6, "head": 0.4}, "clavicle": {"clav": 1}, "shoulder01": {"shoulder": 0.7, "clav": 0.3},
               "upperarm01": {"shoulder": 0.35, "arm": 0.65}, "upperarm02": {"arm": 1}, "lowerarm01": {"fore": 1}, "lowerarm02": {"fore": 1}, "wrist": {"hand": 1}, "upperleg01": {"thigh": 0.6, "leg": 0.4},
               "upperleg02": {"leg": 1}, "lowerleg01": {"shin": 1}, "lowerleg02": {"shin": 1}, "foot": {"foot": 1}}
HAND_STARTS = ("metacarpal", "finger")
FIST_DEGREES = {1: 62, 2: 96, 3: 58}  # how far each part of a finger closes
EDGE_UNIT = 0.0002                    # one step of the stored distance to a plate's edge


@dataclass
class Mesh:
    """Triangles over points; each row of `point_array` is a place, a direction, a place in the picture, a distance and the weights."""
    point_array: np.ndarray
    triangle_array: np.ndarray
    kind: str = "suit"


PLACE, SIDE, PICTURE, EDGE, WEIGHTS = slice(0, 3), slice(3, 6), slice(6, 8), 8, slice(9, 9 + len(BONES))


def load_human(folder: Path) -> tuple[np.ndarray, np.ndarray, dict[str, np.ndarray]]:
    """Give me the places of the muscular man, the places in the picture, and the faces of each group as (corner, picture corner)."""

    place_list, picture_list, face_dict, group = [], [], {}, ""
    for line in (folder / "base.obj").read_text().splitlines():
        kind, _, rest = line.partition(" ")
        if kind == "v":
            place_list.append([float(value) for value in rest.split()[:3]])
        elif kind == "vt":
            picture_list.append([float(value) for value in rest.split()[:2]])
        elif kind == "g":
            group = rest.strip()
        elif kind == "f":
            face_dict.setdefault(group, []).append([[int(value) - 1 for value in corner.split("/")[:2]] for corner in rest.split()])
    place_array = np.array(place_list)
    for target in TARGETS:
        for line in (folder / f"{target}.target").read_text().splitlines():
            if line and not line.startswith("#"):
                number, *move = line.split()
                place_array[int(number)] += [float(value) for value in move[:3]]

    return place_array, np.array(picture_list), {name: np.array(face_list) for name, face_list in face_dict.items()}


def turn_matrix(axis: np.ndarray, angle: float) -> np.ndarray:
    """Give me the turn by `angle` round `axis`."""
    x, y, z = axis / np.linalg.norm(axis)
    cross = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])

    return np.eye(3) + np.sin(angle) * cross + (1 - np.cos(angle)) * cross @ cross


def close_fists(place_array: np.ndarray, joint_dict: dict[str, np.ndarray], weight_dict: dict[str, list]) -> np.ndarray:
    """Give me the same man with both hands closed to fists."""

    moved_array = place_array.copy()
    for half in "LR":
        knuckle_line = joint_dict[f"finger5-1.{half}____head"] - joint_dict[f"finger2-1.{half}____head"]
        for finger in range(1, 6):
            joint_list = [joint_dict[f"finger{finger}-{part}.{half}____head"] for part in (1, 2, 3)] + [joint_dict[f"finger{finger}-3.{half}____tail"]]
            axis = knuckle_line
            bend = np.cross(joint_list[1] - joint_list[0], joint_list[3] - joint_list[2])
            if finger == 1:                                                  # the thumb lies across the closed fingers
                palm = joint_dict[f"finger3-1.{half}____head"] - joint_dict[f"wrist.{half}____head"]
                axis = np.cross(joint_list[3] - joint_list[0], knuckle_line - 0.2 * palm)
                bend = axis
            axis = axis * np.sign(axis @ bend)
            turn, origin = np.eye(3), joint_list[0]
            for part in (1, 2, 3):
                degrees = {1: 20, 2: 34, 3: 44}[part] if finger == 1 else FIST_DEGREES[part]
                before = joint_list[part - 1]
                origin = before if part == 1 else origin + turn @ (before - joint_list[part - 2])
                turn = turn_matrix(axis=axis, angle=np.radians(degrees)) @ turn
                for number, weight in weight_dict[f"finger{finger}-{part}.{half}"]:
                    moved_array[number] += weight * (origin + turn @ (place_array[number] - before) - place_array[number])

    return moved_array


def read_weights(weight_dict: dict[str, list], point_count: int) -> np.ndarray:
    """Give me how much each of his bones moves each point of the body."""

    weight_array = np.zeros((point_count, len(BONES)))
    for name, pair_list in weight_dict.items():
        base, _, half = name.partition(".")
        share_dict = {"hand": 1} if base.startswith(HAND_STARTS) else {"foot": 1} if base.startswith("toe") else BONE_SHARES.get(base, {"head": 1})
        number_list = [number for number, _ in pair_list]
        for bone, share in share_dict.items():
            column = BONES.index(bone if bone in MIDDLE_BONES else bone + half)
            weight_array[number_list, column] += share * np.array([weight for _, weight in pair_list])

    return weight_array / np.maximum(weight_array.sum(axis=1, keepdims=True), 1e-9)


def subdivide(point_array: np.ndarray, face_array: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Give me the same surface with four faces for each one, and rounder (Catmull and Clark). A face is (corner, picture corner), and the
    last two columns of a point are not used: the picture's places are cut apart by the caller."""

    corner_array = face_array
    count = len(point_array)
    middle_array = point_array[corner_array].mean(axis=1)
    edge_array = np.sort(np.stack([corner_array, np.roll(corner_array, -1, axis=1)], axis=2).reshape(-1, 2), axis=1)
    unique_array, edge_of_corner = np.unique(edge_array, axis=0, return_inverse=True)
    edge_of_corner = edge_of_corner.reshape(-1)
    face_of_corner = np.repeat(np.arange(len(corner_array)), 4)
    use_array = np.bincount(edge_of_corner, minlength=len(unique_array))

    # 1. A new point in each edge: between its ends, and between the two faces beside it
    half_array = point_array[unique_array].mean(axis=1)
    beside_array = np.zeros_like(half_array)
    np.add.at(beside_array, edge_of_corner, middle_array[face_of_corner])
    inner = use_array == 2
    edge_point_array = half_array.copy()
    edge_point_array[inner] = (half_array[inner] + beside_array[inner] / 2) / 2

    # 2. The old points move towards their neighbours
    faces_at = np.bincount(corner_array.reshape(-1), minlength=count)
    middle_sum, half_sum, border_sum = (np.zeros_like(point_array) for _ in range(3))
    np.add.at(middle_sum, corner_array.reshape(-1), middle_array[face_of_corner])
    border_count, edge_count = np.zeros(count), np.zeros(count)
    for end in (0, 1):
        np.add.at(half_sum, unique_array[:, end], half_array)
        np.add.at(edge_count, unique_array[:, end], 1)
        np.add.at(border_sum, unique_array[~inner, end], half_array[~inner])
        np.add.at(border_count, unique_array[~inner, end], 1)
    known = np.maximum(faces_at, 1)[:, None]
    old_array = (middle_sum / known + 2 * half_sum / np.maximum(edge_count, 1)[:, None] + (known - 3) * point_array) / known
    border = border_count == 2
    old_array[border] = point_array[border] / 2 + border_sum[border] / 4
    keep = (faces_at == 0) | (border_count > 2) | (border_count == 1)
    old_array[keep] = point_array[keep]

    # 3. Four new faces round each corner
    edge_number = edge_of_corner.reshape(-1, 4) + count
    middle_number = np.arange(len(corner_array)) + count + len(unique_array)
    face_list = [np.stack([corner_array[:, corner], edge_number[:, corner], middle_number, edge_number[:, corner - 1]], axis=1) for corner in range(4)]

    return np.concatenate([old_array, edge_point_array, middle_array]), np.stack(face_list, axis=1).reshape(-1, 4)


def subdivide_picture(picture_array: np.ndarray) -> np.ndarray:
    """Give me the places in the picture of the four new faces of each face; `picture_array` is faces x 4 corners x 2."""
    middle_array = picture_array.mean(axis=1)
    half_array = (picture_array + np.roll(picture_array, -1, axis=1)) / 2
    face_list = [np.stack([picture_array[:, corner], half_array[:, corner], middle_array, half_array[:, corner - 1]], axis=1) for corner in range(4)]

    return np.stack(face_list, axis=1).reshape(-1, 4, 2)


def triangulate(face_array: np.ndarray) -> np.ndarray:
    """Give me two triangles for each face with four corners."""
    return np.concatenate([face_array[:, [0, 1, 2]], face_array[:, [0, 2, 3]]])


def read_sides(place_array: np.ndarray, triangle_array: np.ndarray) -> np.ndarray:
    """Give me the direction each point of the surface looks to."""
    corner = place_array[triangle_array]
    normal_array = np.cross(corner[:, 1] - corner[:, 0], corner[:, 2] - corner[:, 0])
    side_array = np.zeros_like(place_array)
    for end in range(3):
        np.add.at(side_array, triangle_array[:, end], normal_array)

    return side_array / np.maximum(np.linalg.norm(side_array, axis=1, keepdims=True), 1e-12)


def smooth_places(place_array: np.ndarray, triangle_array: np.ndarray, rounds: int) -> np.ndarray:
    """Give me the same surface with its small forms smoothed away."""
    pair_array = np.unique(np.concatenate([triangle_array[:, [0, 1]], triangle_array[:, [1, 2]], triangle_array[:, [2, 0]]]), axis=0)
    pair_array = np.unique(np.concatenate([pair_array, pair_array[:, ::-1]]), axis=0)
    neighbour_count = np.maximum(np.bincount(pair_array[:, 0], minlength=len(place_array)), 1)[:, None]
    for step in range(rounds * 2):
        sum_array = np.zeros_like(place_array)
        np.add.at(sum_array, pair_array[:, 0], place_array[pair_array[:, 1]])
        share = 0.6 if step % 2 == 0 else -0.62                              # out and back, so it does not shrink (Taubin)
        place_array = place_array + share * (np.where(neighbour_count > 1, sum_array / neighbour_count, place_array) - place_array)

    return place_array


def split_at(point_array: np.ndarray, triangle_array: np.ndarray, level: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Give me the points with new ones where the distance is `level`, the triangles above it and those below it."""

    is_above = point_array[:, EDGE] > level
    above_count = is_above[triangle_array].sum(axis=1)
    above_list, below_list = [triangle_array[above_count == 3]], [triangle_array[above_count == 0]]
    for lonely_above in (True, False):
        cut_array = triangle_array[above_count == (1 if lonely_above else 2)]
        if not len(cut_array):
            continue
        first = np.argmax(is_above[cut_array] == lonely_above, axis=1)
        lonely, second, third = (cut_array[np.arange(len(cut_array)), (first + step) % 3] for step in range(3))
        edge_array = np.sort(np.concatenate([np.stack([lonely, second], axis=1), np.stack([lonely, third], axis=1)]), axis=1)
        unique_array, number_array = np.unique(edge_array, axis=0, return_inverse=True)
        low, high = point_array[unique_array[:, 0]], point_array[unique_array[:, 1]]
        share = ((level - low[:, EDGE]) / (high[:, EDGE] - low[:, EDGE]))[:, None]
        number_array = number_array.reshape(-1) + len(point_array)
        to_second, to_third = number_array[:len(cut_array)], number_array[len(cut_array):]
        point_array = np.concatenate([point_array, low + share * (high - low)])
        is_above = np.concatenate([is_above, np.zeros(len(unique_array), dtype=bool)])
        (above_list if lonely_above else below_list).append(np.stack([lonely, to_second, to_third], axis=1))
        (below_list if lonely_above else above_list).extend([np.stack([to_second, second, third], axis=1), np.stack([to_second, third, to_third], axis=1)])

    return point_array, np.concatenate(above_list), np.concatenate(below_list)


def keep_used(point_array: np.ndarray, triangle_array: np.ndarray, kind: str) -> Mesh:
    """Give me a mesh with only the points its triangles use."""
    number_array, triangle_array = np.unique(triangle_array, return_inverse=True)

    return Mesh(point_array=point_array[number_array], triangle_array=triangle_array.reshape(-1, 3), kind=kind)


def cut_plate(skin: Mesh, distance_array: np.ndarray, height: float, bevel: float, kind: str, low: float = 0.001) -> list[Mesh]:
    """Give me a plate that stands `height` over the skin where the distance is above 0, with a slanted edge `bevel` wide."""

    point_array = skin.point_array.copy()
    point_array[:, EDGE] = distance_array
    point_array, triangle_array, _ = split_at(point_array=point_array, triangle_array=skin.triangle_array, level=0)
    point_array, top_array, slant_array = split_at(point_array=point_array, triangle_array=triangle_array, level=bevel)
    share = np.clip(point_array[:, EDGE] / bevel, 0, 1)
    point_array[:, PLACE] += point_array[:, SIDE] * (low + (height - low) * share)[:, None]
    mesh_list = []
    for part_array in (top_array, slant_array):
        if len(part_array):
            mesh = keep_used(point_array=point_array, triangle_array=part_array, kind=kind)
            mesh.point_array[:, SIDE] = read_sides(place_array=mesh.point_array[:, PLACE], triangle_array=mesh.triangle_array)
            mesh_list.append(mesh)

    return mesh_list


def read_limb(place_array: np.ndarray, start: np.ndarray, end: np.ndarray, front: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Give me for each place how far along the limb it is (0 to 1), its angle from the side `front` names, and its distance to the bone."""
    way = end - start
    long = np.linalg.norm(way)
    way = way / long
    along = (place_array - start) @ way
    off = place_array - start - along[:, None] * way
    front = front - (front @ way) * way
    front = front / np.linalg.norm(front)
    beside = np.cross(way, front)

    return along / long, np.arctan2(off @ beside, off @ front), np.linalg.norm(off, axis=1)


def list_plates(place_array: np.ndarray, side_array: np.ndarray, joint_dict: dict[str, np.ndarray]) -> list[tuple[str, float, float, np.ndarray]]:
    """Give me every plate of the costume: what it is made of, how high it stands, how wide its slant is, and the distance to its edge."""

    x, y, z = place_array.T
    wide = np.abs(x)
    is_front = side_array[:, 2] < 0.15
    body = np.minimum(0.235 - wide, y - 0.98)
    turn = np.arctan2(wide, -(z - 0.01))                                      # round the body: 0 in front, pi behind
    plate_list = []
    add = lambda kind, height, bevel, *limits: plate_list.append((kind, height, bevel, np.minimum.reduce([np.broadcast_to(limit, x.shape) for limit in limits])))

    # 1. The breast: one plate from the collar bones down to a point, the ribs under it, and the back
    notch = 0.05 * np.clip(1 - wide / 0.075, 0, 1)
    breast_low, breast_high = 1.31 + wide * 0.34, 1.565 - notch - wide * 0.17
    add("armour", 0.013, 0.006, y - breast_low, breast_high - y, 0.205 - wide, (1.3 - turn) * 0.15, body)
    for number in range(3):
        middle = 1.268 - number * 0.055
        add("armour", 0.008, 0.005, 0.021 - np.abs(y - middle - wide * 0.34), 0.108 - number * 0.006 - wide, wide - 0.0045, -side_array[:, 2] - 0.2, body)
    add("armour", 0.012, 0.006, y - 1.2 - wide * 0.45, 1.585 - y - wide * 0.1, 0.17 - wide, wide - 0.016, (turn - 1.95) * 0.13, body)
    add("gold", 0.013, 0.004, 0.0075 - wide, y - 1.12, 1.56 - y, side_array[:, 2] - 0.1, body)

    # 2. The belt with its buckle, and the plates at the hips
    belt = 1.038 - (z < 0) * 0.012 + wide * 0.03
    add("leather", 0.009, 0.004, 0.024 - np.abs(y - belt), 0.24 - wide)
    add("gold", 0.017, 0.004, 0.026 - np.abs(y - belt) * 0.9 - wide * 0.45, 0.05 - wide, np.where(z < 0, 1.0, -1.0))
    for half in "RL":
        joint = {name: joint_dict[name + half] for name in SIDE_BONES}
        turned = 1.0 if half == "R" else -1.0
        own = np.where(x * turned > 0.02, 1.0, -1.0)
        outside = np.array([turned, 0.0, 0.0])

        # 3. The shoulder in two shells, the upper arm's band
        along, angle, _ = read_limb(place_array=place_array, start=joint["arm"], end=joint["fore"], front=outside + np.array([0.0, 0.9, 0.0]))
        arm_long = np.linalg.norm(joint["fore"] - joint["arm"])
        round_ = (1.35 - np.abs(angle)) * 0.07
        is_arm = np.where(wide > 0.17, own, -1.0)
        add("armour", 0.02, 0.007, (0.3 - along) * arm_long, (along + 0.3) * arm_long, round_ * 1.15, is_arm)
        add("armour", 0.012, 0.006, (0.47 - along) * arm_long, (along - 0.25) * arm_long, round_, is_arm)

        # 4. The forearm's guard and the glove
        along, angle, _ = read_limb(place_array=place_array, start=joint["fore"], end=joint["hand"], front=outside + np.array([0.0, 0.5, 0.2]))
        fore_long = np.linalg.norm(joint["hand"] - joint["fore"])
        is_fore = np.where((wide > 0.33) & (along > -0.3), own, -1.0)
        add("leather", 0.006, 0.004, (along - 0.36) * fore_long, is_fore)
        add("armour", 0.015, 0.006, (along - 0.2 - 0.1 * np.abs(angle)) * fore_long, (0.93 - along) * fore_long, (1.5 - np.abs(angle)) * 0.045, is_fore)
        add("gold", 0.0175, 0.003, (along - 0.42) * fore_long, (0.86 - along) * fore_long, (0.13 - np.abs(angle)) * 0.045, is_fore)

        # 5. The thigh's plate, the knee and the shin
        ahead = np.array([turned * 0.75, 0.0, -1.0])
        along, angle, _ = read_limb(place_array=place_array, start=joint["leg"], end=joint["shin"], front=ahead)
        leg_long = np.linalg.norm(joint["shin"] - joint["leg"])
        is_leg = np.where(y < 0.99, own, -1.0)
        add("armour", 0.011, 0.006, (along - 0.16 - 0.12 * np.abs(angle)) * leg_long, (0.76 - along - 0.07 * np.abs(angle)) * leg_long, (1.05 - np.abs(angle)) * 0.085, is_leg)
        add("armour", 0.016, 0.006, 0.058 - np.hypot(place_array[:, 0] - joint["shin"][0], (y - joint["shin"][1] - 0.005) * 0.85), np.where(z < 0, 1.0, -1.0) * own)

    return plate_list


def list_boot_plates(place_array: np.ndarray, joint_dict: dict[str, np.ndarray]) -> list[tuple[str, float, float, np.ndarray]]:
    """Give me the plates of the boots, which stand on a foot without toes."""

    x, y, _ = place_array.T
    plate_list = []
    for half, turned in (("R", 1.0), ("L", -1.0)):
        shin, foot = joint_dict[f"shin{half}"], joint_dict[f"foot{half}"]
        along, angle, _ = read_limb(place_array=place_array, start=shin, end=foot, front=np.array([turned * 0.15, 0.0, -1.0]))
        long = np.linalg.norm(foot - shin)
        own = np.where(x * turned > 0.02, 1.0, -1.0)
        plate_list.append(("leather", 0.008, 0.005, np.minimum((along - 0.2 - 0.045 * np.abs(angle)) * long, own)))
        plate_list.append(("armour", 0.018, 0.007, np.minimum.reduce([(along - 0.12 - 0.09 * np.abs(angle)) * long, (0.86 - along) * long, (1.15 - np.abs(angle)) * 0.055, own])))
        plate_list.append(("gold", 0.0205, 0.003, np.minimum.reduce([(along - 0.24) * long, (0.8 - along) * long, (0.1 - np.abs(angle)) * 0.055, own])))
        plate_list.append(("armour", 0.014, 0.005, np.minimum.reduce([0.026 - y, own])))             # the sole
        plate_list.append(("armour", 0.015, 0.006, np.minimum.reduce([foot[2] - 0.105 - place_array[:, 2], own])))     # the cap over the toes

    return plate_list


def build_hair(folder: Path, place_array: np.ndarray) -> Mesh:
    """Give me the hair, laid on this head as MakeHuman lays it."""

    scale_dict, fit_list = {}, []
    for line in (folder / "short04.mhclo").read_text().splitlines():
        word_list = line.split()
        if line.startswith(("x_scale", "y_scale", "z_scale")):
            axis = "xyz".index(line[0])
            first, second, long = int(word_list[1]), int(word_list[2]), float(word_list[3])
            scale_dict[axis] = abs(place_array[first, axis] - place_array[second, axis]) / long
        elif len(word_list) == 9 and word_list[0].isdigit():
            fit_list.append([float(word) for word in word_list])
    fit_array = np.array(fit_list)
    corner_array = place_array[fit_array[:, :3].astype(int)]
    scale_array = np.array([-scale_dict[0], scale_dict[1], -scale_dict[2]])      # he is turned to look the other way
    hair_array = (corner_array * fit_array[:, 3:6, None]).sum(axis=1) + fit_array[:, 6:9] * scale_array

    picture_list, face_list = [], []
    for line in (folder / "short04.obj").read_text().splitlines():
        word_list = line.split()
        if line.startswith("vt "):
            picture_list.append([float(word) for word in word_list[1:3]])
        elif line.startswith("f "):
            corner_list = [[int(value) - 1 for value in word.split("/")[:2]] for word in word_list[1:]]
            face_list.extend([[corner_list[0], corner_list[number], corner_list[number + 1]] for number in range(1, len(corner_list) - 1)])
    face_array = np.array(face_list)
    side_array = read_sides(place_array=hair_array, triangle_array=face_array[:, :, 0])

    return join_picture(place_array=hair_array, side_array=side_array, triangle_array=face_array[:, :, 0],
                        picture_array=np.array(picture_list)[face_array[:, :, 1]], weight_array=None, kind="hair")


def join_picture(place_array: np.ndarray,
                 side_array: np.ndarray,
                 triangle_array: np.ndarray,
                 picture_array: np.ndarray,
                 weight_array: np.ndarray | None,
                 kind: str) -> Mesh:
    """Give me a mesh with one point for each place and place in the picture; without weights it hangs on the head."""

    if weight_array is None:
        weight_array = np.zeros((len(place_array), len(BONES)))
        weight_array[:, BONES.index("head")] = 1
    number_array = triangle_array.reshape(-1)
    key_array = np.concatenate([number_array[:, None], np.round(picture_array.reshape(-1, 2) * 65535)], axis=1).astype(np.int64)
    unique_array, triangle_of_corner = np.unique(key_array, axis=0, return_inverse=True)
    source = unique_array[:, 0]
    edge_array = np.zeros((len(source), 1))
    point_array = np.concatenate([place_array[source], side_array[source], unique_array[:, 1:] / 65535, edge_array, weight_array[source]], axis=1)

    return Mesh(point_array=point_array, triangle_array=triangle_of_corner.reshape(-1, 3), kind=kind)


def build_face_plates(skin: Mesh, eye_dict: dict[str, np.ndarray]) -> list[Mesh]:
    """Give me the mask round his eyes and the lenses in it."""

    x, y, z = skin.point_array[:, PLACE].T
    wide = np.abs(x)
    eye = eye_dict["R"]
    is_front = np.where(z < eye[2] + 0.095, 1.0, -1.0)
    behind = np.clip((z - eye[2] - 0.022) / 0.085, 0, 1)                       # it runs to a point over each ear
    top = eye[1] + 0.029 + np.clip(wide - 0.02, 0, 1) * 0.2 - 0.008 * np.clip(1 - wide / 0.014, 0, 1) - behind * 0.02
    low = eye[1] - 0.02 + 0.016 * np.clip(1 - wide / 0.022, 0, 1) + np.clip(wide - 0.045, 0, 1) * 0.3 + behind * 0.034
    mask = np.minimum.reduce([top - y, y - low, is_front])
    slope = (wide - np.abs(eye[0])) * 0.34
    lens = 0.0066 - np.hypot((wide - np.abs(eye[0]) - 0.001) * 0.37, y - eye[1] - 0.001 - slope)
    lens = np.minimum(lens, is_front)

    return [*cut_plate(skin=skin, distance_array=np.minimum(mask, -lens + 0.0002), height=0.0052, bevel=0.0022, kind="mask"),
            *cut_plate(skin=skin, distance_array=lens, height=0.004, bevel=0.001, kind="lens", low=0.003)]


def pack(mesh_list: list[Mesh], joint_dict: dict[str, np.ndarray], eye_dict: dict[str, np.ndarray], output: Path) -> None:
    """Write all meshes into one file: a line that says what stands where, then the numbers."""

    part_list, header_list, at = [], [], 0
    for mesh in mesh_list:
        point_array = mesh.point_array
        order = np.argsort(-point_array[:, WEIGHTS], axis=1)[:, :4]
        weight_array = np.take_along_axis(point_array[:, WEIGHTS], order, axis=1)
        weight_array = np.round(weight_array / weight_array.sum(axis=1, keepdims=True) * 255)
        weight_array[:, 0] += 255 - weight_array.sum(axis=1)
        array_dict = {"place": np.round(point_array[:, PLACE] / REACH * 32767).astype("<i2"), "side": np.round(point_array[:, SIDE] * 32767).astype("<i2"),
                      "picture": np.round(np.clip(point_array[:, PICTURE], 0, 1) * 65535).astype("<u2"), "edge": np.clip(point_array[:, EDGE] / EDGE_UNIT, 0, 255).astype("u1"),
                      "bone": order.astype("u1"), "weight": weight_array.astype("u1"), "corner": mesh.triangle_array.astype("<u4")}
        place_dict = {}
        for name, array in array_dict.items():
            data = array.tobytes()
            place_dict[name] = [at, array.size]
            data += b"\0" * (-len(data) % 4)
            part_list.append(data)
            at += len(data)
        header_list.append({"kind": mesh.kind, **place_dict})
    joint_table = {name: [round(float(value), 5) for value in joint] for name, joint in joint_dict.items()}
    eye_table = {half: [round(float(value), 5) for value in eye] for half, eye in eye_dict.items()}
    header = json.dumps({"reach": REACH,"edgeUnit": EDGE_UNIT, "bones": BONES, "joints": joint_table, "eyes": eye_table, "parts": header_list}).encode()
    header += b" " * (-(len(header) + 4) % 4)
    output.write_bytes(len(header).to_bytes(4, "little") + header + b"".join(part_list))


def write_pictures(folder: Path, output: Path) -> None:
    """Write the skin of the head and the hair as small pictures."""
    skin = Image.open(folder / "young_lightskinned_male_diffuse.png").convert("RGB")
    wide, high = skin.size
    left, top, right, bottom = HEAD_CROP
    head = skin.crop((round(left * wide), round(top * high), round(right * wide), round(bottom * high)))
    ImageEnhance.Contrast(head).enhance(1.12).save(output / "hero-skin.jpg", quality=92)
    Image.open(folder / "short04_diffuse.png").resize((1024, 1024), Image.LANCZOS).save(output / "hero-hair.png", optimize=True)


def build(folder: Path, output: Path) -> None:
    """Build the whole figure and write it."""

    # 1. The man with fists, turned so that he looks to -z, with his feet on the ground
    place_array, picture_array, face_dict = load_human(folder)
    skeleton = json.loads((folder / "default.mhskel").read_text())
    weight_dict = json.loads((folder / "default_weights.mhw").read_text())["weights"]
    human_joint_dict = {name: place_array[number_list].mean(axis=0) for name, number_list in skeleton["joints"].items()}
    place_array = close_fists(place_array=place_array, joint_dict=human_joint_dict, weight_dict=weight_dict)
    low, high = place_array[:BODY_POINTS, 1].min(), place_array[:BODY_POINTS, 1].max()
    scale = HEIGHT / (high - low)
    settle = lambda array: (array - np.array([0, low, 0])) * scale * np.array([-1, 1, -1])
    place_array = settle(place_array)
    joint_dict = {}
    for bone in BONES:
        base, half = (bone, "") if bone in MIDDLE_BONES else (bone[:-1], f".{bone[-1]}")
        joint_dict[bone] = settle(human_joint_dict[f"{JOINTS[base]}{half}____head"])
    eye_dict = {half: settle(human_joint_dict[f"eye.{half}____tail"]) for half in "RL"}
    weight_array = read_weights(weight_dict=weight_dict, point_count=len(place_array))

    # 2. The body, rounder, and its costume: thin cloth all over, then the plates on a smoother form
    body_face = face_dict["body"]
    fine_array, fine_face = subdivide(point_array=np.concatenate([place_array, weight_array], axis=1)[:BODY_POINTS], face_array=body_face[:, :, 0])
    fine_picture = subdivide_picture(picture_array[body_face[:, :, 1]])
    fine_place, fine_weight = fine_array[:, :3], np.clip(fine_array[:, 3:], 0, 1)
    triangle_array = triangulate(fine_face)
    side_array = read_sides(place_array=fine_place, triangle_array=triangle_array)
    as_mesh = lambda place, side, weight, triangles: Mesh(point_array=np.concatenate([place, side, np.zeros((len(place), 3)), weight], axis=1), triangle_array=triangles)
    skin = as_mesh(fine_place, side_array, fine_weight, triangle_array)
    form_array = smooth_places(place_array=fine_place, triangle_array=triangle_array, rounds=14)
    form = as_mesh(form_array, read_sides(place_array=form_array, triangle_array=triangle_array), fine_weight, triangle_array)
    neck, head = joint_dict["neck"], joint_dict["head"]
    collar = neck[1] + 0.052 - (fine_place[:, 2] - neck[2]) * -0.42 - fine_place[:, 1]
    is_boot = np.minimum(fine_place[:, 1] - 0.3, 1.0)                         # the boots have their own form below the shin
    mesh_list = cut_plate(skin=skin, distance_array=np.minimum(collar, is_boot), height=0.004, bevel=0.003, kind="suit")
    for kind, height, bevel, distance_array in list_plates(place_array=form_array, side_array=form.point_array[:, SIDE], joint_dict=joint_dict):
        mesh_list.extend(cut_plate(skin=form, distance_array=np.minimum(distance_array, is_boot), height=height, bevel=bevel, kind=kind))
    ring = np.minimum(collar + 0.002, 0.016 - collar)
    mesh_list.extend(cut_plate(skin=form, distance_array=np.where(np.abs(fine_place[:, 0]) < 0.12, ring, -1), height=0.012, bevel=0.004, kind="armour"))

    # 3. The boots, from MakeHuman's form for tights, whose feet have no toes
    tight_face = face_dict["helper-tights"][:, :, 0]
    number_array, tight_face = np.unique(tight_face, return_inverse=True)
    tight_place = place_array[number_array]
    boot_array, boot_face = np.concatenate([tight_place, weight_array[number_array]], axis=1), tight_face.reshape(-1, 4)
    boot_face = boot_face[(tight_place[boot_face][:, :, 1] < 0.62).all(axis=1)]
    for _ in range(2):
        boot_array, boot_face = subdivide(point_array=boot_array, face_array=boot_face)
    boot_triangle = triangulate(boot_face)
    boot_place = boot_array[:, :3]
    boot = as_mesh(boot_place, read_sides(place_array=boot_place, triangle_array=boot_triangle), np.clip(boot_array[:, 3:], 0, 1), boot_triangle)
    for kind, height, bevel, distance_array in list_boot_plates(place_array=boot_place, joint_dict=joint_dict):
        mesh_list.extend(cut_plate(skin=boot, distance_array=distance_array, height=height, bevel=bevel, kind=kind))

    # 4. The head with its photographed skin, the mask and the hair
    is_head = (fine_place[fine_face][:, :, 1] > neck[1] - 0.02).all(axis=1) & (np.abs(fine_place[fine_face][:, :, 0]) < 0.12).all(axis=1)
    left, top, right, bottom = HEAD_CROP
    head_picture = fine_picture[is_head]
    head_picture = np.stack([(head_picture[:, :, 0] - left) / (right - left), (head_picture[:, :, 1] - (1 - bottom)) / (bottom - top)], axis=2)
    is_seen = ((head_picture > -0.01) & (head_picture < 1.01)).all(axis=(1, 2))      # the inside of the mouth is elsewhere in the picture
    head_face, head_picture = fine_face[is_head][is_seen], head_picture[is_seen]
    head_triangle = triangulate(head_face)
    head_corner = np.concatenate([head_picture[:, [0, 1, 2]], head_picture[:, [0, 2, 3]]])
    mesh_list.append(join_picture(place_array=fine_place, side_array=side_array, triangle_array=head_triangle, picture_array=head_corner, weight_array=fine_weight, kind="skin"))
    face_form = smooth_places(place_array=fine_place, triangle_array=triangle_array, rounds=5)
    face = as_mesh(face_form, read_sides(place_array=face_form, triangle_array=triangle_array), fine_weight, head_triangle)
    mesh_list.extend(build_face_plates(skin=face, eye_dict=eye_dict))
    mesh_list.append(build_hair(folder=folder, place_array=place_array))

    output.mkdir(exist_ok=True)
    pack(mesh_list=mesh_list, joint_dict=joint_dict, eye_dict=eye_dict, output=output / "hero-body.bin")
    write_pictures(folder=folder, output=output)
    for kind in KINDS:
        count = sum(len(mesh.triangle_array) for mesh in mesh_list if mesh.kind == kind)
        print(f"{kind}: {count} triangles")
    print({name: [round(float(value), 3) for value in joint] for name, joint in joint_dict.items() if not name.endswith("L")})


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path, help="the folder with MakeHuman's files")
    options = parser.parse_args()
    build(folder=options.folder, output=Path(__file__).resolve().parent / "assets")


if __name__ == "__main__":
    main()
