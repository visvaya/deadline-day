import type { OfferType } from "../../data/types";
import { CZAS_DODATKOWY, MAX_PRZECIAGNIEC } from "../../data/balance";
import { money } from "../../logic/format";
import { feeReach } from "../../logic/offers";
import { StickyActionBar } from "./sticky-action-bar";

/** What the haggle can do, or what only it can do when cash is short. */
const haggleDetail = (offerType: OfferType, reach: ReturnType<typeof feeReach>): string => {
  if (reach === "haggle") return "Zakup możliwy po obniżce odstępnego";
  if (reach === "none") return "Nawet po obniżce nie wystarczy";
  if (offerType === "SPRZEDAZ") return "Losowo: wyższa kwota transferu albo oferta przepada";
  if (offerType === "WOLNY") return "Losowo: niższa płaca albo wybiera inny klub";
  if (offerType === "PRZEDLUZENIE") return "Losowo: niższa płaca albo odchodzi po sezonie";
  return "Losowo: niższa kwota transferu, niższa płaca albo oferta przepada";
};

export const ActionBar = ({
  offerType,
  price,
  wage,
  stalls,
  timerEnabled,
  cash,
  onTake,
  onHaggle,
  onStall,
  onPass,
}: {
  offerType: OfferType;
  price: number;
  wage: number;
  stalls: number;
  timerEnabled: boolean;
  cash: number;
  onTake: () => void;
  onHaggle: () => void;
  onStall: () => void;
  onPass: () => void;
}) => {
  const isSale = offerType === "SPRZEDAZ";
  const isFreeAgent = offerType === "WOLNY";
  const isExtension = offerType === "PRZEDLUZENIE";
  const takeLabel = isSale
    ? "Sprzedaj"
    : isFreeAgent
      ? "Podpisz kontrakt"
      : isExtension
        ? "Przedłuż kontrakt"
        : "Bierz";
  // Cash never blocks a sale, which brings money, or an extension, a wage.
  const reach = isSale || isExtension ? "outright" : feeReach(price, cash);
  const takeDetail =
    reach !== "outright"
      ? `Brakuje ${money(price - cash)}`
      : isSale
        ? `Wpływ ${money(price)}. Z płac zejdzie ${money(wage)}/rok`
        : isExtension
          ? `Płaca ${money(price)}/rok do końca gry`
          : `${price === 0 ? "Bez odstępnego" : `Odstępne ${money(price)}`}. Płaca ${money(wage)}/rok`;
  const stallDetail = isSale
    ? `+${CZAS_DODATKOWY} s, ale kwota spada · ${stalls} z ${MAX_PRZECIAGNIEC}`
    : isExtension
      ? `+${CZAS_DODATKOWY} s, ale żądanie rośnie · ${stalls} z ${MAX_PRZECIAGNIEC}`
      : `+${CZAS_DODATKOWY} s, ale drożej na stałe · ${stalls} z ${MAX_PRZECIAGNIEC}`;
  const passLabel = isSale ? "Zatrzymaj zawodnika" : isExtension ? "Nie przedłużaj" : "Pas";

  return (
    <StickyActionBar label="Decyzja w sprawie oferty">
      <button
        type="button"
        className="dd-action-primary"
        data-dd-action="bierz"
        disabled={reach !== "outright"}
        onClick={onTake}
      >
        {takeLabel}
        <small>{takeDetail}</small>
      </button>
      <div className="dd-action-secondary-row">
        <button
          type="button"
          className="dd-action-secondary"
          data-dd-action="targ"
          onClick={onHaggle}
          disabled={reach === "none"}
        >
          Targuj się
          <small>{haggleDetail(offerType, reach)}</small>
        </button>
        {timerEnabled && (
          <button
            type="button"
            className="dd-action-secondary"
            data-dd-action="czas"
            onClick={onStall}
            disabled={stalls >= MAX_PRZECIAGNIEC}
          >
            Przeciągnij
            <small>{stalls >= MAX_PRZECIAGNIEC ? "Limit wykorzystany" : stallDetail}</small>
          </button>
        )}
      </div>
      <button type="button" className="dd-action-pass" data-dd-action="pas" onClick={onPass}>
        {passLabel}
      </button>
    </StickyActionBar>
  );
};
