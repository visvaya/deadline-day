import type { OfferType } from "../data/types";
import {
  FREE_AGENT_CAP,
  FREE_AGENT_INSTEAD_CHANCE,
  OFFER_TYPE_WEIGHTS,
} from "../data/market-reaction";
import type { Rng } from "./rng";

export type OfferWeights = readonly (readonly [OfferType, number])[];

/** What one card may still be, from one attempt at it to the next. */
export type CardMix = {
  slot: "regular" | "last";
  weights: OfferWeights;
  /** No attempt at this card has been thrown away yet. */
  firstAttempt: boolean;
  /** A purchase was thrown away because the club cannot pay for it. */
  replacesPurchase: boolean;
};

/** The types a card can be at all: an extension needs someone to extend, and a
 * club in debt cannot sign even a free agent. */
export const openingMix = (lastCard: boolean, canExtend: boolean, cash: number): CardMix => {
  const slot = lastCard ? "last" : "regular";
  const weights: OfferWeights = OFFER_TYPE_WEIGHTS[slot];
  return {
    slot,
    weights: weights.filter(
      ([type]) => (type !== "PRZEDLUZENIE" || canExtend) && (type !== "WOLNY" || cash >= 0)
    ),
    firstAttempt: true,
    replacesPurchase: false,
  };
};

const total = (weights: OfferWeights): number => weights.reduce((sum, [, w]) => sum + w, 0);

/** One rng.next() over the weights. */
export const drawOfferType = (rng: Rng, weights: OfferWeights): OfferType => {
  let left = rng.next() * total(weights);
  for (const [type, weight] of weights) {
    if (left < weight) return type;
    left -= weight;
  }
  return "SPRZEDAZ";
};

const without = (weights: OfferWeights, types: readonly OfferType[]): OfferWeights =>
  weights.filter(([type]) => !types.includes(type));

/**
 * The chance that a dropped purchase becomes a free agent: the configured one,
 * lowered so that free agents drawn outright plus those standing in for a
 * purchase stay within the cap.
 */
const freeAgentInsteadChance = ({ slot, weights }: CardMix): number => {
  const sum = total(weights);
  const share = (types: readonly OfferType[]): number =>
    (sum - total(without(weights, types))) / sum;
  const outright = share(["WOLNY"]);
  if (outright === 0) return 0;
  const room = (FREE_AGENT_CAP[slot] - outright) / share(["KUPNO", "PANIC"]);
  return Math.max(0, Math.min(FREE_AGENT_INSTEAD_CHANCE[slot], room));
};

/**
 * The mix for the next attempt, after a signing was drawn and thrown away.
 * Whether this card may be a free agent is settled once, by its first draw, so
 * a run of dropped purchases cannot add up to more of them.
 */
export const mixAfterRejection = (
  rng: Rng,
  mix: CardMix,
  drawn: OfferType,
  unaffordable: boolean
): CardMix => {
  const kept =
    mix.firstAttempt && drawn !== "WOLNY" ? without(mix.weights, ["WOLNY"]) : mix.weights;
  if (!unaffordable) return { ...mix, weights: kept, firstAttempt: false };

  const instead = mix.firstAttempt && rng.next() < freeAgentInsteadChance(mix);
  return {
    ...mix,
    weights: instead ? [["WOLNY", 1]] : without(kept, ["KUPNO", "PANIC"]),
    firstAttempt: false,
    replacesPurchase: true,
  };
};
