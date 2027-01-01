// How near the camera comes to a dancer in a wide picture. A wide picture is low, so a distance that suits a tall one leaves her small in a wide empty land, and the flowers round
// her with her. The eye and its aim go towards her together: the direction stays, so the sky and all that is far off stays where it is, and only she and what is near her grows.
import {mix, smooth} from "./song.js";

const MIDDLE = 3.75;              // half of her height: this point keeps its place in the picture
const TALL = 7.5;                 // her height in the world
const SHARE = 0.43;               // so much of a wide picture's height a frame as high as she takes at least

// `view`: {eye, aim, fov, ...} of a shot, with vectors that have x, y and z. Returns a view of the same kind; a shot that is near enough stays as it is.
// A shot that looks down from high above, or at a thing far from the stage, is left alone. Both go over slowly, or the picture would jump in the middle of a shot
export function comeNear(view, {isTall, share = SHARE}) {
  const {eye, aim, fov} = view, far = Math.hypot(eye.x, eye.z), most = TALL / (2 * share * Math.tan(fov / 2 * Math.PI / 180));
  if (isTall || far <= most) return view;
  const isAtHer = (1 - smooth(7, 12, eye.y)) * (1 - smooth(2.5, 5, Math.abs(aim.x))) * (1 - smooth(10, 16, -aim.z)), near = mix(1, most / far, isAtHer);
  const pull = (point) => { const other = point.clone(); other.set(point.x * near, MIDDLE + (point.y - MIDDLE) * near, point.z * near); return other; };

  return {...view, eye: pull(eye), aim: pull(aim)};
}
