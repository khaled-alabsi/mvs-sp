// Draws one picture after the other and holds the newest back, so that pictures drawn while the graphics card was lost never reach the video.
//
// Windows takes the card from a page that was frozen for long. The page then draws black, after that the browser's sign for a broken page, and goes
// on as if nothing had happened, but a text painted on a canvas of its own stays empty. Nothing but a page started anew is whole again.
const HELD_PICTURES = 30;    // 1 second: a video of 2026-12-29 had 9 black pictures and 15 white ones after a pause
const MOST_LOSSES = 5;       // a card lost more often than this is broken or too full

// `drawPicture(frame)` gives a picture, `isCardLost()` says whether the card was lost since the page started, `startAgain()` starts a new page,
// `send(picture, frame)` takes a picture that is surely right
export async function drawHeldPictures({from, to, drawPicture, isCardLost, startAgain, send}) {
  let heldList = [], losses = 0, frame = from;
  while (frame < to) {
    const picture = await drawPicture(frame);
    if (await isCardLost()) {
      losses += 1;
      if (losses > MOST_LOSSES) throw new Error(`the graphics card was lost ${losses} times`);
      frame -= heldList.length;
      heldList = [];
      console.log(`the graphics card was lost: the page starts again at frame ${frame}`);
      await startAgain();
      continue;
    }
    heldList.push(picture);
    frame += 1;
    if (heldList.length > HELD_PICTURES) await send(heldList.shift(), frame - heldList.length - 1);
  }
  for (const [number, picture] of heldList.entries()) await send(picture, to - heldList.length + number);
}
