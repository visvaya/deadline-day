import type { SeasonChangePeriod } from "./player-tile-utils";

/** A sign of the squad tiles quoted in the legend, in the grey it has on a tile. */
const mark = (glyph: string) => <span className="dd-mark">{glyph}</span>;

/** What the numbers and the signs of the squad tiles above it mean. */
export const SquadLegend = ({ changePeriod }: { changePeriod: SeasonChangePeriod }) => (
  <p className="dd-note dd-formation-note">
    Duża liczba to podstawowy, mniejsza pod spodem to zmiennik. Znak przed wiekiem mówi wyłącznie o
    wieku: {mark("▲")} wzrastający potencjał, {mark("≈")} szczytowa forma, {mark("▼")} osłabienie.
    Moment szczytu zależy od pozycji gracza.
    {changePeriod === "unknown" ? (
      <>
        {" "}
        Obok oceny pojawi się jej zmiana wobec poprzedniego sezonu. Na razie stoi tam {mark("↕")}?,
        bo pierwszy sezon się jeszcze nie skończył.
      </>
    ) : (
      <>
        {" "}
        Obok oceny stoi jej zmiana wobec poprzedniego sezonu ({mark("↕")}0: bez zmian, {mark("↕")}?:
        brak danych).{" "}
        {changePeriod === "fresh"
          ? "Kolor pokazujemy tylko tutaj, raz na sezon."
          : "Widziałeś ją już na początku sezonu, więc nie ma tu koloru."}
      </>
    )}
  </p>
);
