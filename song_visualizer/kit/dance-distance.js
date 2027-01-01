// How near the camera comes to a dancer. From too far away she is small in a wide empty land or under a high empty sky, and the flowers round her with her. The eye and its aim go towards her together: the direction stays, so the sky and all that is far off stays where it is, and only she and what is near her grows.
import {mix, smooth} from "./song.js";

const MIDDLE = 3.75;              // half of her height: this point keeps its place in the picture
const TALL = 7.5;                 // her height in the world
const SHARE = 0.43;               // so much of a wide picture's height a frame as high as she takes at least
const SHARE_TALL = 0.33;          // the same for a tall picture: nearer, and its narrow sides cut the flowers at both sides of her and the two dancers beside her

// A tall picture shows only a third of a wide one's width, so its camera sees `tallWider` times as much, but never more than TALL_FOV_MOST
const TALL_FOV_MOST = 95, TALL_WIDER = 1.45;
export const findTallFov = (fov, tallWider = TALL_WIDER) => Math.min(TALL_FOV_MOST, fov * tallWider);

// `view`: {eye, aim, fov, ...} of a shot, with vectors that have x, y and z. Returns a view of the same kind; a shot that is near enough stays as it is.
// A shot that looks down from high above, or at a thing far from the stage, is left alone. Both go over slowly, or the picture would jump in the middle of a shot
export function comeNear(view, {isTall, share = isTall ? SHARE_TALL : SHARE}) {
  const {eye, aim, fov} = view, far = Math.hypot(eye.x, eye.z), seen = isTall ? findTallFov(fov) : fov, most = TALL / (2 * share * Math.tan(seen / 2 * Math.PI / 180));
  if (far <= most) return view;
  const isAtHer = (1 - smooth(7, 12, eye.y)) * (1 - smooth(2.5, 5, Math.abs(aim.x))) * (1 - smooth(10, 16, -aim.z)), near = mix(1, most / far, isAtHer);
  const pull = (point) => { const other = point.clone(); other.set(point.x * near, MIDDLE + (point.y - MIDDLE) * near, point.z * near); return other; };

  return {...view, eye: pull(eye), aim: pull(aim)};
}
