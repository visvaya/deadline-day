// Fetches the club crests before any card asks for them, so a crest is drawn together with its card. A career
// can show every one of them (the club screen, the club an offered player comes from, the buyer), so all are
// fetched: the league's first, which the club screen shows at once, then the rest.
import { CLUB_VISUALS, LIST_CREST_MEDIA, clubVisual, listCrestSrcSet } from "../data/club-visuals";
import { CLUBS } from "../data/clubs";

const LEAGUE_CRESTS = CLUBS.flatMap((club) => clubVisual(club.clubId)?.crest ?? []);
const OTHER_CRESTS = Object.values(CLUB_VISUALS)
  .map((visual) => visual.crest)
  .filter((crest) => !LEAGUE_CRESTS.includes(crest));

// Held for the life of the page: an image the page still holds is drawn again without asking the server,
// although the host's headers ask for that on every other use.
const held: HTMLImageElement[] = [];

/** Resolves when the image has arrived or failed; a card that shows a failed one asks for it again. */
const fetchImage = (candidates: { src: string } | { srcset: string }): Promise<void> =>
  new Promise((settle) => {
    const image = new Image();
    image.fetchPriority = "low";
    image.addEventListener("load", () => settle(), { once: true });
    image.addEventListener("error", () => settle(), { once: true });
    Object.assign(image, candidates);
    held.push(image);
  });

// Set by the browser when the player asks it to save data; not every browser has it.
const savesData = (device: object): boolean =>
  "connection" in device &&
  typeof device.connection === "object" &&
  device.connection !== null &&
  "saveData" in device.connection &&
  device.connection.saveData === true;

/**
 * @param device the browser's `navigator`
 */
export const preloadCrests = async (
  device: object,
  drawsSmallCrests = window.matchMedia(LIST_CREST_MEDIA).matches,
  fetchCrest = fetchImage
): Promise<void> => {
  if (savesData(device)) return;
  await Promise.all([
    ...LEAGUE_CRESTS.map((src) => fetchCrest({ src })),
    // The club list's small crests, in the one density this screen uses.
    ...(drawsSmallCrests
      ? CLUBS.map(({ clubId }) => fetchCrest({ srcset: listCrestSrcSet(clubId) }))
      : []),
  ]);
  await Promise.all(OTHER_CRESTS.map((src) => fetchCrest({ src })));
};
