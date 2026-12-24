import { clubVisual } from "../../data/club-visuals";
import type { ClubRecord, EuropeanCup } from "../../data/types";
import { EUROPEAN_CUP_LOGOS, EUROPEAN_CUP_NAMES } from "../european-cup-names";

export const ClubHeading = ({
  club,
  details,
  cup,
}: {
  club: ClubRecord;
  details?: string;
  /** Shown as a plain word, not a color - design-system.md reserves the
   * colored badge for the league table only. */
  cup?: EuropeanCup | null | undefined;
}) => (
  <div className="dd-club-heading">
    <span className="dd-club-crest">
      <img src={clubVisual(club.clubId)?.crest} alt="" />
    </span>
    <div>
      <h1 tabIndex={-1}>{club.name}</h1>
      {(details || cup) && (
        <p>
          {details}
          {details && cup ? " · " : null}
          {cup && (
            <>
              <img className="dd-cup-i" src={EUROPEAN_CUP_LOGOS[cup]} alt="" />
              {EUROPEAN_CUP_NAMES[cup]}
            </>
          )}
        </p>
      )}
    </div>
  </div>
);
