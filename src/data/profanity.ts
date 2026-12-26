/**
 * Words the manager form refuses in a name. A product policy, not a security
 * boundary: the game never publishes the name, it only shows it back to the
 * player who typed it.
 *
 * Only whole words count (`src/logic/manager-identity.ts`), so a longer name
 * that contains one passes. Words that are also real first names or surnames
 * (Kokot, Fiut, Fick, Ficken, Wichser, Wanker, Connard, Kutasy, Kyrpa and the
 * like) are left out on purpose: refusing somebody's own name is worse than
 * missing an insult. Two known exceptions: Hitler, listed although it is also
 * a rare first name, and the surname Fück, which loses its diacritic when
 * names are compared.
 */
const listed = (words: string): readonly string[] => words.split(", ");

export const MANAGER_PROFANITY_WORDS: readonly string[] = [
  // English, and names of hate known everywhere
  ...listed("fuck, fucker, fucking, nigger, nigga, faggot, bitch, whore, cunt"),
  ...listed("penis, porno, rapist, nazis, hitler"),
  // Polish
  ...listed("kurwa, kurwy, kurwo, kurewka, skurwiel, skurwysyn, chuj, chuje, chujek, huj"),
  ...listed("pizda, pizdy, pizdo, cipa, cipy, cwel, ciota, cioty, dziwka, dziwki, dziwko"),
  ...listed("jebac, jebaka, jebany, jebana, jebane, jebani, jebie, jebal, pojeb, zajebal"),
  ...listed("pojebany, pojebana, zajebany, zajebisty, wyjebany, pierdol, pierdole, pierdolony"),
  ...listed("pierdolona, spierdalaj, wypierdalaj, pedal, pedaly, ruchac"),
  // Czech, Slovak, Slovenian and Croatian
  ...listed("zmrd, zmrdi, skurvysyn, kurvysyn, buzerant, kurva, kurvy, kurvo, jebem"),
  ...listed("jebote, mrdat, mrdka, hovno, kurac"),
  // German
  ...listed("fotze, hurensohn, arschloch, schwuchtel, missgeburt, nutte, schlampe"),
  // French
  ...listed("encule, connasse, salope, pute, putain"),
  // Finnish and Norwegian
  ...listed("neekeri, kusipaa, runkkari, vittu, huora, mulkku, drittsekk"),
  // Japanese
  ...listed("ちんこ, チンコ, ちんぽ, チンポ, まんこ, マンコ, 死ね, くたばれ"),
];
