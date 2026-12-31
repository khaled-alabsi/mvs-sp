// A study for the camera of kit/foldworld-visits.js, no video's scene yet: a night of floating towns, from which one dives through the open window of one house into a world
// of black stone, agate and crystals.
import * as THREE from "three";
import {buildVisitedDive, findVisitTimes} from "../kit/foldworld-visits.js";
import {findRockLook} from "./geodes.js";
import {findTownLook} from "./townfall.js";

// `parts.study` names the side on which the thing stands, and behind a "-" which thing: "left-eye". The window stands in the town, every other thing in the world of stone
export function buildLitwindow(parts) {
  const {x: width, y: height} = parts.renderer.getSize(new THREE.Vector2()), isTall = height > width;
  const [first] = findVisitTimes(parts.song), [side, thing = "window"] = (parts.study || "left").split("-");
  const town = findTownLook("b0", isTall), rock = findRockLook("c24");
  return buildVisitedDive({...parts, study: null}, thing === "window" ? [town, rock] : [rock, town], [{at: first, side, thing}]);
}
