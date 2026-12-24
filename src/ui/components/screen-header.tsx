import type { ClubRecord, EuropeanCup, Player } from "../../data/types";
import { Hud } from "./hud";
import { TopBar } from "./top-bar";
import type { ComponentProps } from "react";

/** The TopBar+Hud pair every gameplay screen opens with. Pulled out once
 * both needed the same `cup` prop, which would otherwise duplicate the same
 * two-component block across four screens. */
export const ScreenHeader = ({
  prawa,
  club,
  cup,
  squad,
  cash,
  forecast,
  currentOffer,
  totalOffers,
}: {
  prawa: string;
  club: ClubRecord;
  cup: EuropeanCup | null;
  squad: readonly Player[];
  cash: number;
  /** The season's frozen income forecast, or why there is none. */
  forecast: ComponentProps<typeof Hud>["forecast"];
  currentOffer?: number;
  totalOffers?: number;
}) => {
  return (
    <>
      <TopBar prawa={prawa} club={club} cup={cup} />
      <Hud
        squad={squad}
        cash={cash}
        clubId={club.clubId}
        forecast={forecast}
        currentOffer={currentOffer}
        totalOffers={totalOffers}
      />
    </>
  );
};
