import type { ClubKit } from "./club-visuals";

/**
 * Where each club's visual facts come from: the Wikipedia article and access
 * date, the away kit (stored for later screens, not drawn yet), and the
 * kit-body image a patterned home shirt was read from. Not imported by the
 * UI, so none of it costs bundle bytes; tests read it to check provenance.
 *
 * The home kits and countries stay in `club-visuals.ts`; the two share club
 * ids and the data test checks they name the same sixty clubs. The home
 * patterns and the kit-body file of each were read by eye from the Wikipedia
 * kit body images on 2026-12-23.
 */
type SourcedKit = ClubKit & {
  /** The kit-body image an away pattern came from, when it has one. */
  readonly patternSource?: string;
};

type ClubVisualSource = {
  /** The club's Wikipedia article, English first, Polish where it fills a gap. */
  readonly sourceUrl: string;
  readonly accessedOn: string;
  /** The kit-body image the home pattern was read from. Required whenever
   * the club's home kit has a pattern. */
  readonly patternSource?: string;
  readonly awayKit?: SourcedKit;
};

export const CLUB_VISUAL_SOURCES: Readonly<Record<string, ClubVisualSource>> = {
  "lech-poznan": {
    sourceUrl: "https://en.wikipedia.org/wiki/Lech_Pozna%C5%84",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_lech2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  "legia-warszawa": {
    sourceUrl: "https://en.wikipedia.org/wiki/Legia_Warsaw",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#00842c" },
  },
  "rakow-czestochowa": {
    sourceUrl: "https://en.wikipedia.org/wiki/Rak%C3%B3w_Cz%C4%99stochowa",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_rakow2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  "jagiellonia-bialystok": {
    sourceUrl: "https://en.wikipedia.org/wiki/Jagiellonia_Bia%C5%82ystok",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_jagiellonia2627h.png",
    awayKit: { bodyColor: "#fefce7" },
  },
  "pogon-szczecin": {
    sourceUrl: "https://en.wikipedia.org/wiki/Pogo%C5%84_Szczecin",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_pogonszczecin2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  "gornik-zabrze": {
    sourceUrl: "https://en.wikipedia.org/wiki/G%C3%B3rnik_Zabrze",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#000000" },
  },
  cracovia: {
    sourceUrl: "https://en.wikipedia.org/wiki/KS_Cracovia",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_cracovia2627h.png",
    awayKit: { bodyColor: "#000000" },
  },
  "widzew-lodz": {
    sourceUrl: "https://en.wikipedia.org/wiki/Widzew_%C5%81%C3%B3d%C5%BA",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_widzew2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  "slask-wroclaw": {
    sourceUrl: "https://en.wikipedia.org/wiki/%C5%9Al%C4%85sk_Wroc%C5%82aw",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ffffff" },
  },
  "piast-gliwice": {
    sourceUrl: "https://en.wikipedia.org/wiki/Piast_Gliwice",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#000000" },
  },
  "radomiak-radom": {
    sourceUrl: "https://en.wikipedia.org/wiki/Radomiak_Radom",
    accessedOn: "2026-12-23",
  },
  "korona-kielce": {
    sourceUrl: "https://en.wikipedia.org/wiki/Korona_Kielce",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_korona2526h.png",
    awayKit: { bodyColor: "#000000" },
  },
  "motor-lublin": {
    sourceUrl: "https://en.wikipedia.org/wiki/Motor_Lublin",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#000044" },
  },
  "zaglebie-lubin": {
    sourceUrl: "https://en.wikipedia.org/wiki/Zag%C5%82%C4%99bie_Lubin",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#b0b0b0" },
  },
  "wisla-plock": {
    sourceUrl: "https://en.wikipedia.org/wiki/Wis%C5%82a_P%C5%82ock",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ffffff" },
  },
  "wisla-krakow": {
    sourceUrl: "https://en.wikipedia.org/wiki/Wis%C5%82a_Krak%C3%B3w",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ffffff" },
  },
  "gks-katowice": {
    sourceUrl: "https://en.wikipedia.org/wiki/GKS_Katowice",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_gieksa2627h.png",
    awayKit: { bodyColor: "#00502b" },
  },
  "wieczysta-krakow": {
    sourceUrl: "https://en.wikipedia.org/wiki/Wieczysta_Krak%C3%B3w",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_wieczysta2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  "polonia-warszawa": {
    sourceUrl: "https://en.wikipedia.org/wiki/Polonia_Warsaw",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ff0000" },
  },
  "ruch-chorzow": {
    sourceUrl: "https://en.wikipedia.org/wiki/Ruch_Chorz%C3%B3w",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ffffff" },
  },
  "arka-gdynia": {
    sourceUrl: "https://en.wikipedia.org/wiki/Arka_Gdynia",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#000066" },
  },
  "miedz-legnica": {
    sourceUrl: "https://en.wikipedia.org/wiki/Mied%C5%BA_Legnica",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ff0000" },
  },
  "lks-lodz": {
    sourceUrl: "https://en.wikipedia.org/wiki/%C5%81KS_%C5%81%C3%B3d%C5%BA",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_lkslodz2627h.png",
    awayKit: { bodyColor: "#000000" },
  },
  "lks-nieciecza": {
    sourceUrl: "https://en.wikipedia.org/wiki/Bruk-Bet_Termalica_Nieciecza",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#000066" },
  },
  "polonia-bytom": {
    sourceUrl: "https://en.wikipedia.org/wiki/Polonia_Bytom",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_bytom2526h.png",
  },
  "podbeskidzie-bielsko-biala": {
    sourceUrl: "https://en.wikipedia.org/wiki/Podbeskidzie_Bielsko-Bia%C5%82a",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#0000ff" },
  },
  "odra-opole": {
    sourceUrl: "https://en.wikipedia.org/wiki/Odra_Opole",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_odra25h.png",
    awayKit: { bodyColor: "#ff0000" },
  },
  "pogon-grodzisk-mazowiecki": {
    sourceUrl: "https://en.wikipedia.org/wiki/Pogo%C5%84_Grodzisk_Mazowiecki",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_adidasstriped24wr.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  "stal-mielec": {
    sourceUrl: "https://en.wikipedia.org/wiki/Stal_Mielec",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_stalmielec2526h.png",
    awayKit: { bodyColor: "#0000ff" },
  },
  "puszcza-niepolomice": {
    sourceUrl: "https://en.wikipedia.org/wiki/Puszcza_Niepo%C5%82omice",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#008000", sleeveColor: "#004300" },
  },
  "chrobry-glogow": {
    sourceUrl: "https://en.wikipedia.org/wiki/Chrobry_G%C5%82og%C3%B3w",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_chrobry2425h.png",
    awayKit: { bodyColor: "#000000" },
  },
  "warta-poznan": {
    sourceUrl: "https://en.wikipedia.org/wiki/Warta_Pozna%C5%84",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ffffff" },
  },
  "unia-skierniewice": {
    sourceUrl: "https://pl.wikipedia.org/wiki/Unia_Skierniewice",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#fff200" },
  },
  "lechia-gdansk": {
    sourceUrl: "https://en.wikipedia.org/wiki/Lechia_Gda%C5%84sk",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_lechiagdansk2526h.png",
    awayKit: { bodyColor: "#000000" },
  },
  "stal-rzeszow": {
    sourceUrl: "https://en.wikipedia.org/wiki/Stal_Rzesz%C3%B3w_(football)",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#00adff" },
  },
  "pogon-siedlce": {
    sourceUrl: "https://en.wikipedia.org/wiki/MKP_Pogo%C5%84_Siedlce",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ff0000" },
  },
  brighton: {
    sourceUrl: "https://en.wikipedia.org/wiki/Brighton_%26_Hove_Albion_F.C.",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_brighton2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  "borussia-dortmund": {
    sourceUrl: "https://en.wikipedia.org/wiki/Borussia_Dortmund",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#000000" },
  },
  benfica: {
    sourceUrl: "https://en.wikipedia.org/wiki/S.L._Benfica",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ffffff" },
  },
  porto: {
    sourceUrl: "https://en.wikipedia.org/wiki/FC_Porto",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_porto2627h.png",
    awayKit: { bodyColor: "#41001d" },
  },
  ajax: {
    sourceUrl: "https://en.wikipedia.org/wiki/AFC_Ajax",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_ajax2627h.png",
    awayKit: { bodyColor: "#000000" },
  },
  psv: {
    sourceUrl: "https://en.wikipedia.org/wiki/PSV_Eindhoven",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_psv2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  feyenoord: {
    sourceUrl: "https://en.wikipedia.org/wiki/Feyenoord",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_feyenoord2627h.png",
  },
  celtic: {
    sourceUrl: "https://en.wikipedia.org/wiki/Celtic_F.C.",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_celtic2627h.png",
    awayKit: { bodyColor: "#114b40" },
  },
  "club-brugge": {
    sourceUrl: "https://en.wikipedia.org/wiki/Club_Brugge_KV",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_brugge2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  "red-bull-salzburg": {
    sourceUrl: "https://en.wikipedia.org/wiki/FC_Red_Bull_Salzburg",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#900018" },
  },
  "rc-lens": {
    sourceUrl: "https://en.wikipedia.org/wiki/RC_Lens",
    accessedOn: "2026-12-23",
  },
  besiktas: {
    sourceUrl: "https://en.wikipedia.org/wiki/Be%C5%9Fikta%C5%9F_J.K.",
    accessedOn: "2026-12-23",
  },
  bologna: {
    sourceUrl: "https://en.wikipedia.org/wiki/Bologna_FC_1909",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_bologna2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  udinese: {
    sourceUrl: "https://en.wikipedia.org/wiki/Udinese_Calcio",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_udinese2627h.png",
    awayKit: { bodyColor: "#000066" },
  },
  lecce: {
    sourceUrl: "https://en.wikipedia.org/wiki/US_Lecce",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_lecce2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  genoa: {
    sourceUrl: "https://en.wikipedia.org/wiki/Genoa_CFC",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_genoa2627h.png",
  },
  augsburg: {
    sourceUrl: "https://en.wikipedia.org/wiki/FC_Augsburg",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#016c76" },
  },
  "mainz-05": {
    sourceUrl: "https://en.wikipedia.org/wiki/1._FSV_Mainz_05",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ffffff" },
  },
  "stade-rennais": {
    sourceUrl: "https://en.wikipedia.org/wiki/Stade_Rennais_FC",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ffffff" },
  },
  "krc-genk": {
    sourceUrl: "https://en.wikipedia.org/wiki/KRC_Genk",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#ffffff" },
  },
  "fc-kobenhavn": {
    sourceUrl: "https://en.wikipedia.org/wiki/F.C._Copenhagen",
    accessedOn: "2026-12-23",
  },
  "norwich-city": {
    sourceUrl: "https://en.wikipedia.org/wiki/Norwich_City_F.C.",
    accessedOn: "2026-12-23",
    awayKit: {
      bodyColor: "#000000",
      pattern: "vertical-stripes",
      secondColor: "#ffffff",
      patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_thinwhitestripes.png",
    },
  },
  cagliari: {
    sourceUrl: "https://en.wikipedia.org/wiki/Cagliari_Calcio",
    accessedOn: "2026-12-23",
    patternSource: "https://en.wikipedia.org/wiki/File:Kit_body_cagliari2627h.png",
    awayKit: { bodyColor: "#ffffff" },
  },
  "vfl-wolfsburg": {
    sourceUrl: "https://en.wikipedia.org/wiki/VfL_Wolfsburg",
    accessedOn: "2026-12-23",
    awayKit: { bodyColor: "#c6d1ce" },
  },
};
