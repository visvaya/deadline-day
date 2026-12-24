/**
 * @vitest-environment jsdom
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import type { OfferType } from "../../src/data/types";
import { money } from "../../src/logic/format";
import { ActionBar } from "../../src/ui/components/action-bar";

const bar = (offerType: OfferType, price: number, cash: number) => {
  const markup = renderToStaticMarkup(
    createElement(ActionBar, {
      offerType,
      price,
      cash,
      wage: 0.1,
      stalls: 0,
      timerEnabled: true,
      onTake: () => {},
      onHaggle: () => {},
      onStall: () => {},
      onPass: () => {},
    })
  );
  const host = new DOMParser().parseFromString(markup, "text/html");
  const button = (action: string) =>
    host.querySelector<HTMLButtonElement>(`[data-dd-action="${action}"]`)!;
  return { take: button("bierz"), haggle: button("targ") };
};

describe("the action bar and the club's cash", () => {
  test("a purchase within reach can be taken and haggled as usual", () => {
    const { take, haggle } = bar("KUPNO", 1, 2);

    expect([take.disabled, haggle.disabled]).toEqual([false, false]);
    expect(take.textContent).toContain(money(1));
    expect(haggle.textContent).toContain("Losowo");
  });

  test("only a lower fee pays for it: the gap is named and the haggle says so", () => {
    const { take, haggle } = bar("KUPNO", 1.2, 1);

    expect([take.disabled, haggle.disabled]).toEqual([true, false]);
    expect(take.textContent).toContain(`Brakuje ${money(0.2)}`);
    expect(haggle.textContent).toContain("Zakup możliwy po obniżce odstępnego");
  });

  test("stalls can push it out of reach, and then no haggle is offered", () => {
    const { take, haggle } = bar("PANIC", 1.5, 1);

    expect([take.disabled, haggle.disabled]).toEqual([true, true]);
    expect(haggle.textContent).toContain("Nawet po obniżce nie wystarczy");
  });

  test.each(["SPRZEDAZ", "PRZEDLUZENIE"] as const)("%s is never blocked by cash", (typ) => {
    const { take, haggle } = bar(typ, 5, 0);

    expect([take.disabled, haggle.disabled]).toEqual([false, false]);
  });
});
