// Which picture sheets of the filmed clips stay on the graphics card. Every sheet stays loaded in main memory, and the card gets one again when it is seen again:
// a close view for a 4K video has about 20 sheets of 60 MB, and all of a song's close views at once would fill a card of 12 GB.

// `recentList` is the list this hands on from call to call, the sheet seen last at its end; when it holds more than `kept`, the oldest leaves the card
export function keepOnCard(recentList, sheet, kept) {
  if (recentList.at(-1) === sheet) return;
  if (recentList.includes(sheet)) recentList.splice(recentList.indexOf(sheet), 1);
  recentList.push(sheet);
  if (recentList.length > kept) recentList.shift().dispose();
}
