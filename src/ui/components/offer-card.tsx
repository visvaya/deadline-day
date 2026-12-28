import { useId } from "react";
import {
  CLUB_COUNTRY_NAMES,
  clubIdForName,
  clubVisual,
  type ClubVisual,
  type KitPattern,
} from "../../data/club-visuals";
import { accentOutlineTone } from "../contrast-tone";
import type {
  EuropeanCup,
  Formation,
  MarketState,
  Offer,
  OvrChange,
  Player,
  PositionCode,
} from "../../data/types";
import { ord, pl, pluralFormPl, YEAR_FORMS, money } from "../../logic/format";
import { PURCHASE_SWAP_MESSAGE } from "../../logic/decision-messages";
import { xiInOrder, substitutes } from "../../logic/squad";
import { positionDepth, positionQuality, positionRole } from "./position-summary";
import {
  getAgeTrend,
  getOvrTone,
  seasonChangeBadge,
  wasMeasured,
  type SeasonChangePeriod,
} from "./player-tile-utils";
import { Tile } from "./tile";
import { PlayerReports } from "./player-reports";
import { InfoPopover } from "./info-popover";

const OFFER_DETAILS: Record<
  Offer["typ"],
  { label: string; className: string; sender: string; club: string }
> = {
  KUPNO: {
    label: "Kupno",
    className: "is-purchase",
    sender: "Agent proponuje ci zakup zawodnika.",
    club: "Klub nieujawniony",
  },
  PANIC: {
    label: "Kupno",
    className: "is-purchase",
    sender: "Agent proponuje transfer w ostatniej chwili.",
    club: "Klub nieujawniony",
  },
  SPRZEDAZ: {
    label: "Sprzedaż",
    className: "is-sale",
    sender: "Inny klub chce kupić twojego zawodnika.",
    club: "Twój klub",
  },
  WOLNY: {
    label: "Wolny agent",
    className: "is-free-agent",
    sender: "Zawodnik jest dostępny bez odstępnego.",
    club: "Bez klubu",
  },
  PRZEDLUZENIE: {
    label: "Przedłużenie",
    className: "is-extension",
    // Overridden per-offer below with the position noun phrase - this is
    // only the fallback if that lookup ever misses.
    sender: "Kontrakt twojego zawodnika wygasa po sezonie.",
    club: "Twój klub",
  },
};

/**
 * The club line split around the club's name, so its crest can sit beside it.
 *
 * A free agent has no club now, but he played somewhere last season - and the
 * analyst report names that club's level further down, in the past tense, so
 * the line has to say which club that was. Both read the same `sourceClub`,
 * so they cannot drift apart.
 */
const offerClubLine = (offer: Offer, fallback: string): { lead: string; club: string } => {
  // Falsy, not `=== null`, on purpose: a game saved before this field existed
  // resumes with the key absent, and the engine revision does not change here,
  // so that save is still loaded rather than discarded.
  if (!offer.sourceClub) return { lead: "", club: fallback };
  const lead = offer.typ === "WOLNY" ? "ostatnio " : "";
  return { lead, club: offer.sourceClub };
};

/**
 * The line under the player's name. For someone else's player: the club he
 * comes from and its crest. For our own the header already names the club, so
 * what is left to say is the tenure.
 */
const OfferClubLine = ({ offer, currentClubName }: { offer: Offer; currentClubName: string }) => {
  if (offer.typ === "SPRZEDAZ" || offer.typ === "PRZEDLUZENIE") {
    const since = offer.zawodnik.wKlubieOd;
    return (
      <p className="dd-offer-club">
        {since === 0 ? "w klubie od początku" : `w klubie od ${ord(since)} sezonu`}
      </p>
    );
  }
  const { lead, club } = offerClubLine(offer, OFFER_DETAILS[offer.typ].club);
  const clubId = clubIdForName(club);
  /* Our own crest is already in the header, so the line does not repeat it. */
  const visual = clubId === clubIdForName(currentClubName) ? undefined : clubVisual(clubId);
  return (
    <p className="dd-offer-club">
      {lead}
      {visual && <img className="dd-club-mark" src={visual.crest} alt="" />}
      {club}
    </p>
  );
};

/** The rating under its label, the change beside the label, then the age. */
const OfferScore = ({
  player,
  change,
}: {
  player: Player;
  change: ReturnType<typeof seasonChangeBadge> | null;
}) => {
  const trend = getAgeTrend(player);
  return (
    <div className="dd-offer-score">
      <p className="dd-offer-rating">
        <span className="dd-offer-rating-label">ocena</span>
        <strong className={getOvrTone(player.ovr)}>{player.ovr}</strong>
        {change && (
          <span className={`dd-season-change ${change.tone}`} aria-label={change.label}>
            {change.marker && (
              <span className="dd-season-change-marker" aria-hidden="true">
                {change.marker}
              </span>
            )}
            <span className="dd-season-change-value">{change.text}</span>
          </span>
        )}
      </p>
      {/* The glyph stands against the age it is computed from, as on a squad tile. */}
      <p className="dd-offer-age">
        <span className="dd-age-trend" aria-label={trend.label}>
          {trend.glyph}
        </span>
        <strong>{player.wiek}</strong> {pluralFormPl(player.wiek, YEAR_FORMS)}
      </p>
    </div>
  );
};

/** Noun phrase for "Kontrakt twojego {X} wygasa po sezonie." - accusative,
 * matching the mockup's "Kontrakt twojego napastnika wygasa po sezonie." */
const POSITION_NOUN_ACCUSATIVE: Record<PositionCode, string> = {
  BR: "bramkarza",
  LO: "lewego obrońcy",
  ŚO: "środkowego obrońcy",
  PO: "prawego obrońcy",
  CLS: "lewego wahadłowego",
  CPS: "prawego wahadłowego",
  ŚPD: "defensywnego pomocnika",
  ŚP: "środkowego pomocnika",
  LP: "lewego pomocnika",
  PP: "prawego pomocnika",
  ŚPO: "ofensywnego pomocnika",
  LS: "lewego skrzydłowego",
  PS: "prawego skrzydłowego",
  CN: "cofniętego napastnika",
  N: "napastnika",
  POM: "pomocnika",
  ŚN: "napastnika",
};

type MarketLabel = { label: string; className: string };

const HIGH_PRICES = "wysokie ceny";
const LOW_PRICES = "niskie ceny";
const USUAL_PRICES: MarketLabel = { label: "zwykłe ceny", className: "is-neutral" };

/** The market multiplies the fee: the words say what prices do, the colour whether that is good for the player. */
const PURCHASE_MARKET_LABELS: Record<MarketState, MarketLabel> = {
  obfity: { label: LOW_PRICES, className: "is-positive" },
  spokoj: USUAL_PRICES,
  pusty: { label: HIGH_PRICES, className: "is-negative" },
};
const SALE_MARKET_LABELS: Record<MarketState, MarketLabel> = {
  obfity: { label: LOW_PRICES, className: "is-negative" },
  spokoj: USUAL_PRICES,
  pusty: { label: HIGH_PRICES, className: "is-positive" },
};

/** On the other cards the market moves no amount, only the risk of losing a haggle (`marketHaggleShift`). */
const HAGGLE_MARKET_LABELS: Record<MarketState, MarketLabel | null> = {
  obfity: { label: "łatwiejsze negocjacje", className: "is-positive" },
  spokoj: null,
  pusty: { label: "trudniejsze negocjacje", className: "is-negative" },
};

const MARKET_LABELS: Record<Offer["typ"], Record<MarketState, MarketLabel | null>> = {
  KUPNO: PURCHASE_MARKET_LABELS,
  SPRZEDAZ: SALE_MARKET_LABELS,
  PANIC: HAGGLE_MARKET_LABELS,
  WOLNY: HAGGLE_MARKET_LABELS,
  PRZEDLUZENIE: HAGGLE_MARKET_LABELS,
};

/** Null when the market changes nothing on this card. */
export const marketLabel = (
  offerType: Offer["typ"],
  marketState: MarketState
): MarketLabel | null => MARKET_LABELS[offerType][marketState];

/* A 32x32 shirt: round collar, set-in sleeves and a slightly curved hem. */
const SHIRT_PATH =
  "M11.5 3 6 5 2 11.5l4.5 3L8 13v16q8 1.8 16 0V13l1.5 1.5 4.5-3L26 5l-5.5-2q-4.5 4-9 0z";
const SLEEVES = "M0 0h9.5L8 13v3H0zM32 0h-9.5L24 13v3h8z";
const COLLAR = "M11.5 3q4.5 4 9 0";
const CUFFS = "M2 11.5l4.5 3M30 11.5l-4.5 3";
const PATTERN_PATHS: Record<KitPattern, string> = {
  "vertical-stripes": "M9 0h3v32H9zM15 0h3v32h-3zM21 0h3v32h-3z",
  hoops: "M0 8h32v4H0zM0 16h32v4H0zM0 24h32v4H0z",
  halves: "M16 0h16v32H16z",
  "center-stripe": "M12 0h8v32h-8z",
  "chest-band": "M0 13h32v6H0z",
};

const playerClubKit = (offer: Offer, currentClubName: string) => {
  if (offer.typ === "WOLNY") return undefined;
  const name =
    offer.typ === "SPRZEDAZ" || offer.typ === "PRZEDLUZENIE"
      ? currentClubName
      : (offer.sourceClub ?? "");
  return clubVisual(clubIdForName(name))?.homeKit;
};

const PlayerKit = ({ offer, currentClubName }: { offer: Offer; currentClubName: string }) => {
  const clipId = useId();
  const kit = playerClubKit(offer, currentClubName);
  const isFreeAgent = offer.typ === "WOLNY";
  const tone = kit ? accentOutlineTone(kit.bodyColor) : "dark";
  const classes = `dd-player-kit${isFreeAgent ? " is-free-agent" : kit ? "" : " is-neutral"} is-${tone}`;
  const { nazwa, wiek, ovr } = offer.zawodnik;
  const number = 1 + ((ovr * 7 + wiek * 11 + nazwa.length) % 98);
  /* A plain shirt has no second colour, so its collar and cuffs take the ink
     of the number and stay visible on the body. */
  const trim = kit?.secondColor ?? kit?.sleeveColor;
  return (
    <span className={classes} aria-hidden="true">
      <svg viewBox="0 0 32 32" focusable="false">
        <defs>
          <clipPath id={clipId}>
            <path d={SHIRT_PATH} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <path className="dd-kb" d={SHIRT_PATH} fill={kit?.bodyColor} />
          {kit?.pattern && kit.secondColor && (
            <path
              className="dd-kit-pattern"
              d={PATTERN_PATHS[kit.pattern]}
              fill={kit.secondColor}
            />
          )}
          {kit?.sleeveColor && <path d={SLEEVES} fill={kit.sleeveColor} />}
          <path className={`dd-kit-trim is-cuff${trim ? "" : " is-ink"}`} d={CUFFS} stroke={trim} />
        </g>
        <path className={`dd-kit-trim${trim ? "" : " is-ink"}`} d={COLLAR} stroke={trim} />
        {/* Drawn over the fills, so a white kit keeps its shape on the white card. */}
        <path className="dd-kit-edge" d={SHIRT_PATH} />
        <text className="dd-kn" x="16" y="24" textAnchor="middle">
          {number}
        </text>
      </svg>
    </span>
  );
};

/**
 * Where the offered player would slot in on his position.
 *
 * The single most useful thing this block can say: it answers "what does this
 * transfer actually change" without the player comparing tiles himself, under
 * a clock. For a player who is already ours it states the role he holds now,
 * which is the same question asked from the other side of a sale.
 *
 * Ranked against our players on that position only - not the whole squad -
 * because that is the competition he actually faces.
 */
const transferRole = (
  offer: Offer,
  squad: readonly Player[],
  formation: Formation
): { label: string; value: string } => {
  const own = offer.typ === "SPRZEDAZ" || offer.typ === "PRZEDLUZENIE";

  return {
    label: own ? "Obecny status zawodnika" : "Status zawodnika po transferze",
    value: positionRole(offer.zawodnik, squad, formation),
  };
};

/**
 * The card's way into the squad drawer, with a glance at the position first.
 *
 * The preview came back after being cut for a release: without it the player
 * has to open the drawer to learn anything about the position at all, and the
 * offer clock is running while he does. Quality and depth at a glance is
 * exactly what this block is for.
 *
 * The whole block is the button, so a press anywhere in it opens the drawer -
 * aiming at the small label was a trap, because the tiles are the obvious
 * thing to press and they did nothing. That is legal again because the
 * non-interactive Tile renders phrasing content now: a <span> holding
 * <span>s, no <div> and no <ul>, and role="group" is not interactive, so
 * there is no nested-interactive failure.
 */
const PositionSquad = ({
  offer,
  squad,
  formation,
  inEurope,
  seasonalChanges,
  changePeriod,
  offerPlayerId,
  onOpen,
}: {
  offer: Offer;
  squad: readonly Player[];
  formation: Formation;
  inEurope: boolean;
  seasonalChanges: OvrChange;
  changePeriod: SeasonChangePeriod;
  offerPlayerId?: string | undefined;
  onOpen: () => void;
}) => {
  const position = offer.zawodnik.poz;
  const xi = xiInOrder(squad, formation);
  const starters = xi.filter((player) => player.poz === position && !("brak" in player));
  const bench = substitutes(squad, formation).filter((player) => player.poz === position);
  const expectedStarters = formation.pozycje.find((slot) => slot.kod === position)?.xi ?? 1;
  const depth = positionDepth(starters.length, bench.length);
  const quality = positionQuality(squad, formation, position, inEurope);
  const role = transferRole(offer, squad, formation);

  return (
    <button
      type="button"
      className="dd-offer-position-squad dd-offer-squad-trigger"
      // Named by its contents, not by an aria-label: a label replaced
      // everything below with "otwórz kadrę", hiding the position lines from
      // screen readers and failing WCAG 2.5.3 (the name has to contain the
      // visible text) for speech input.
      aria-haspopup="dialog"
      aria-controls="squad-drawer"
      // WebKit does not focus a button when it is clicked, unlike Chromium.
      // SquadDrawer restores focus to whatever was focused when it opened, so
      // without this the drawer sent focus back to <body> on Safari and iOS -
      // a tab from there restarts at the top of the document instead of
      // continuing from the trigger. Focusing explicitly costs nothing where
      // the browser already did it.
      onClick={(event) => {
        event.currentTarget.focus();
        onOpen();
      }}
    >
      <span className="dd-offer-section-label">
        <span>Kadra</span>
        {/* Not "rozwiń": nothing expands in place - a drawer opens over the
            card, showing the whole formation rather than this position alone.
            The word promised the wrong thing and undersold what is behind it.
            A chevron says "this leads somewhere", which is what happens. */}
        <span className="dd-offer-squad-cue">
          cała kadra
          <span aria-hidden="true">›</span>
        </span>
      </span>
      {/* Tiles left, two label/value lines filling the room to their right.
          Stacked, the tiles left most of the block empty - two 78px cards in
          a card this wide - and an unlabelled phrase gave no clue what it was
          describing. Same dot-leader grammar as the report's metadata rows. */}
      <span className="dd-offer-position-body">
        <span className="dd-offer-position-tiles">
          {starters.slice(0, expectedStarters).map((player, index) => (
            <Tile
              key={player.id}
              player={player}
              substitutes={index === 0 ? bench : []}
              highlighted={false}
              seasonalChanges={seasonalChanges}
              changePeriod={changePeriod}
              offerPlayerId={offerPlayerId}
            />
          ))}
        </span>
        <span className="dd-offer-position-lines">
          {/* Kept, not deleted: the tiles beside this already show the same
              thing, so the row was repeating what the reader can see. It goes
              back by dropping the `hidden`. */}
          <span className="dd-offer-position-line" hidden>
            <span className="dd-metadata-label">Głębia pozycji</span>
            <span className="dd-metadata-leader" aria-hidden="true" />
            <span className="dd-metadata-value">{depth}</span>
          </span>
          <span className="dd-offer-position-line">
            <span className="dd-metadata-label">Jakość pozycji</span>
            <span className="dd-metadata-leader" aria-hidden="true" />
            <span className="dd-metadata-value">{quality}</span>
          </span>
          <span className="dd-offer-position-line">
            <span className="dd-metadata-label">{role.label}</span>
            <span className="dd-metadata-leader" aria-hidden="true" />
            <span className="dd-metadata-value">{role.value}</span>
          </span>
        </span>
      </span>
    </button>
  );
};

/* Only another club: ours is already in the header. */
const senderClubVisual = (offer: Offer) =>
  offer.typ === "SPRZEDAZ" && offer.buyer ? clubVisual(offer.buyer.clubId) : undefined;

const offerSenderText = (
  offer: Offer,
  details: (typeof OFFER_DETAILS)[Offer["typ"]],
  buyer: string | null,
  isExtension: boolean
): string =>
  isExtension
    ? `Kontrakt twojego ${POSITION_NOUN_ACCUSATIVE[offer.zawodnik.poz]} wygasa po sezonie.`
    : buyer
      ? `${buyer} chce kupić twojego zawodnika.`
      : details.sender;

const SenderClubMark = ({ visual }: { visual: ClubVisual }) => (
  <span className="dd-sc">
    <img className="dd-scr" src={visual.crest} alt="" />
    {visual.country && (
      <img
        className="dd-sf"
        src={`/flags/${visual.country}.svg`}
        alt={CLUB_COUNTRY_NAMES[visual.country]}
      />
    )}
  </span>
);

export const OfferCard = ({
  offer,
  squad,
  formation,
  europeanCup,
  marketState,
  price,
  wage,
  cash,
  cashAfter,
  totalWagesAfter,
  forecastAfter,
  currentClubName,
  timer,
  seasonalChanges,
  changePeriod,
  onOpenSquad,
}: {
  offer: Offer;
  squad: readonly Player[];
  formation: Formation;
  europeanCup: EuropeanCup | null;
  marketState: MarketState;
  price: number;
  wage: number;
  cash: number;
  cashAfter: number;
  totalWagesAfter: number;
  forecastAfter: number;
  currentClubName: string;
  timer: { current: number; maximum: number } | null;
  /** Per-player OVR delta from the last development pass, for the squad
   * tiles and - for our own player only - the rating line. */
  seasonalChanges: OvrChange;
  changePeriod: SeasonChangePeriod;
  onOpenSquad: () => void;
}) => {
  const details = OFFER_DETAILS[offer.typ];
  const market = marketLabel(offer.typ, marketState);
  const buyer = offer.buyer?.name ?? null;
  const isSale = offer.typ === "SPRZEDAZ";
  const isExtension = offer.typ === "PRZEDLUZENIE";
  // Decides "trener:" vs "skaut:" and which club name shows - both of the
  // player's own squad's offer types. isSale alone still governs the fee block's own wording,
  // since PRZEDLUZENIE has a third, wage-shaped block of its own below.
  const isOwnPlayer = isSale || isExtension;
  // Only our own player has a history the club could know. For KUPNO, WOLNY
  // and PANIC there is nothing to show and inventing it would be a channel
  // outside the closed catalogue of hidden-ceiling signals. The squad tiles below are unaffected:
  // those are our players whatever the offer type is.
  const ownChange = isOwnPlayer
    ? seasonChangeBadge(
        seasonalChanges.byPlayer[offer.zawodnik.id],
        changePeriod,
        wasMeasured(offer.zawodnik.wKlubieOd, seasonalChanges.season)
      )
    : null;
  const share =
    cash > 0 && !isSale && !isExtension ? Math.min(100, Math.max(0, (price / cash) * 100)) : 0;
  const sender = offerSenderText(offer, details, buyer, isExtension);
  const senderVisual = senderClubVisual(offer);

  return (
    <article className={`dd-offer-card ${details.className}`} aria-labelledby="offer-player-name">
      <div className="dd-offer-sender">
        {senderVisual && <SenderClubMark visual={senderVisual} />}
        <span className="dd-st">
          {offer.replacesPurchase ? (
            /* Keyed by the offer, so an open panel does not carry over to the next card. */
            <InfoPopover
              key={offer.zawodnik.id}
              after={sender}
              text={PURCHASE_SWAP_MESSAGE}
              label="Dlaczego ta oferta"
              action="zamiana-objasnienie"
            />
          ) : (
            sender
          )}
        </span>
        {timer && (
          <span className="dd-offer-clock">
            <strong>{timer.current}</strong>
            <span>sek</span>
          </span>
        )}
      </div>
      {timer && (
        <div
          className={`dd-timer${timer.current <= 5 ? " napiete" : ""}`}
          role="progressbar"
          aria-label="Czas do automatycznego odrzucenia oferty"
          aria-valuemin={0}
          aria-valuemax={timer.maximum}
          aria-valuenow={timer.current}
        >
          <i style={{ width: `${(timer.current / timer.maximum) * 100}%` }} />
        </div>
      )}
      <div className="dd-offer-body">
        <div className="dd-offer-identity">
          <PlayerKit offer={offer} currentClubName={currentClubName} />
          <div className="dd-offer-who">
            <div className="dd-offer-kind">
              {details.label} · {offer.zawodnik.poz}
            </div>
            <h2 className="dd-offer-name" id="offer-player-name">
              {offer.zawodnik.nazwa}
            </h2>
            <OfferClubLine offer={offer} currentClubName={currentClubName} />
          </div>
          <OfferScore player={offer.zawodnik} change={ownChange} />
        </div>

        <section className="dd-offer-fee" aria-label="Warunki i skutki transakcji">
          <div className="dd-offer-fee-primary">
            <div>
              <span>{isExtension ? "Dostaje" : isSale ? "Wpływ" : "Odstępne"}</span>
              <strong className={!isExtension && price === 0 ? "is-zero" : undefined}>
                {isExtension ? money(wage) : price === 0 ? "bez odstępnego" : money(price)}
              </strong>
            </div>
            <div>
              <span>{isExtension ? "Chce dostawać" : "Płaca/rok"}</span>
              <strong>{money(isExtension ? price : wage)}</strong>
            </div>
          </div>
          <div
            className="dd-cash-share"
            role={isOwnPlayer ? undefined : "progressbar"}
            aria-hidden={isOwnPlayer ? "true" : undefined}
            aria-label={isOwnPlayer ? undefined : "Udział odstępnego w dostępnej kasie"}
            aria-valuemin={isOwnPlayer ? undefined : 0}
            aria-valuemax={isOwnPlayer ? undefined : 100}
            aria-valuenow={isOwnPlayer ? undefined : Math.round(share)}
          >
            {!isOwnPlayer && <i style={{ width: `${share}%` }} />}
          </div>
          {market && (
            <div className={`dd-offer-market ${market.className}`}>Rynek: {market.label}</div>
          )}
          <div className="dd-offer-effects">
            <div>
              <strong className={cashAfter < 0 ? "is-negative" : ""}>{pl(cashAfter)}</strong>
              <span>{isExtension ? "kasa bez zmian" : "kasa po"}</span>
            </div>
            <div>
              <strong>{pl(totalWagesAfter)}</strong>
              <span>łączne płace po</span>
            </div>
            <div>
              <strong className={forecastAfter < 0 ? "is-negative" : "is-positive"}>
                {forecastAfter > 0 ? "+" : ""}
                {pl(forecastAfter)}
              </strong>
              <span>zmiana budżetu po</span>
            </div>
          </div>
        </section>

        <PositionSquad
          offer={offer}
          squad={squad}
          formation={formation}
          inEurope={europeanCup !== null}
          seasonalChanges={seasonalChanges}
          changePeriod={changePeriod}
          // Only for an offer about one of ours: a purchase's player is not in
          // the squad, so there would be nobody in these tiles to mark.
          offerPlayerId={isOwnPlayer ? offer.zawodnik.id : undefined}
          onOpen={onOpenSquad}
        />

        <PlayerReports
          staffAssessment={offer.staffAssessment}
          analystReport={offer.analystReport}
          position={offer.zawodnik.poz}
          currentOvr={offer.zawodnik.ovr}
          pastTense={offer.typ === "WOLNY"}
        />
      </div>
    </article>
  );
};
