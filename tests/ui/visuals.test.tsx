/**
 * @vitest-environment jsdom
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { clubById } from "../../src/data/clubs";
import { CLUB_VISUALS } from "../../src/data/club-visuals";
import type { Offer } from "../../src/data/types";
import { FORMACJE } from "../../src/data/positions";
import { ClubHeading } from "../../src/ui/components/club-heading";
import { LeagueTable } from "../../src/ui/components/league-table";
import { OfferCard } from "../../src/ui/components/offer-card";

const parse = (markup: string): HTMLElement =>
  new DOMParser().parseFromString(markup, "text/html").body;

const offerOf = (
  type: Offer["typ"],
  sourceClub: string | null,
  buyer: Offer["buyer"] = null
): Offer => ({
  typ: type,
  zawodnik: {
    id: "hidden-id-xyz",
    nazwa: "Jan Kowalski",
    poz: "ŚP",
    wiek: 24,
    ovr: 71,
    sufit: 99,
    moj: type === "SPRZEDAZ" || type === "PRZEDLUZENIE",
    cenaZakupu: null,
    ageAtSigning: null,
    mnoznikPlacy: 1,
    wKlubieOd: 0,
    kontraktOd: 0,
    wygasa: false,
  },
  cena: 1,
  sourceClub,
  buyer,
  staffAssessment: {
    source: "scout",
    focus: "potential",
    outlook: "leagueLevel",
    confidence: "medium",
    isFirstObservation: false,
  },
  analystReport: {
    metrics: [
      { metricId: "goalsPreventedPer90", percentile: 50, value: 0.1 },
      { metricId: "positioningErrorAverage", percentile: 50, value: 1.5 },
    ] as Offer["analystReport"]["metrics"],
    minutes: 1000,
    sampleTier: "medium",
    period: { season: 1, window: "summer" },
    contextTier: "mid",
  },
});

const renderCard = (offer: Offer, currentClubName = "Lech Poznań"): HTMLElement =>
  parse(
    renderToStaticMarkup(
      createElement(OfferCard, {
        offer,
        squad: [offer.zawodnik],
        formation: FORMACJE["4-3-3"],
        europeanCup: null,
        marketState: "spokoj",
        price: 1,
        wage: 0.2,
        cash: 2,
        cashAfter: 1,
        totalWagesAfter: 2,
        forecastAfter: 0,
        currentClubName,
        timer: null,
        seasonalChanges: { season: 1, byPlayer: {} },
        changePeriod: "fresh",
        onOpenSquad: () => undefined,
      })
    )
  );

describe("club crests and competition logos", () => {
  test("the club heading shows the real crest image and the cup logo beside its name", () => {
    const heading = parse(
      renderToStaticMarkup(createElement(ClubHeading, { club: clubById("lech-poznan"), cup: "LM" }))
    );
    const crest = heading.querySelector<HTMLImageElement>(".dd-club-crest img");
    expect(crest?.getAttribute("src")).toBe(CLUB_VISUALS["lech-poznan"]!.crest);
    expect(crest?.getAttribute("alt")).toBe("");
    expect(heading.querySelector(".dd-club-crest svg")).toBeNull();
    expect(heading.textContent).toContain("Liga Mistrzów");
    const cupLogo = heading.querySelector<HTMLImageElement>("img.dd-cup-i");
    expect(cupLogo?.getAttribute("src")).toBe("/competitions/ucl.svg");
    expect(cupLogo?.getAttribute("alt")).toBe("");
  });

  test("the league table shows the league logo with its text name and cup logos on badges", () => {
    const table = parse(
      renderToStaticMarkup(
        createElement(LeagueTable, {
          rows: [
            { club: "Lech", points: 10, goalsFor: 5, goalsAgainst: 1, isPlayer: true },
            { club: "Legia", points: 8, goalsFor: 4, goalsAgainst: 2 },
          ],
          caption: "Tabela",
          spots: [
            { klub: "Lech", puchar: "LM" },
            { klub: "Legia", puchar: "LK" },
          ],
        })
      )
    );
    const leagueLogo = table.querySelector<HTMLImageElement>(".dd-lg-logo img");
    expect(leagueLogo?.getAttribute("src")).toBe("/competitions/ekstraklasa.svg");
    expect(leagueLogo?.getAttribute("alt")).toBe("");
    expect(table.querySelector(".dd-lg-logo")?.textContent).toContain("Ekstraklasa");
    expect(table.querySelector(".dd-cup-badge img")).toBeNull();
    expect(table.textContent).toContain("LM");
    expect(table.textContent).toContain("LK");
  });
});

describe("offer card crests, flags and shirt", () => {
  test("a known buyer puts its crest in the sender bar; a foreign buyer also gets its flag", () => {
    const domestic = renderCard(
      offerOf("SPRZEDAZ", null, { clubId: "legia-warszawa", name: "Legia", origin: "domestic" })
    );
    expect(domestic.querySelector(".dd-offer-sender img")?.getAttribute("src")).toBe(
      "/crests/legia-warszawa.svg"
    );
    expect(domestic.querySelector(".dd-offer-sender .dd-sf")).toBeNull();

    const foreign = renderCard(
      offerOf("SPRZEDAZ", null, {
        clubId: "borussia-dortmund",
        name: "Borussia Dortmund",
        origin: "foreign",
      })
    );
    expect(foreign.querySelector(".dd-offer-sender .dd-scr")?.getAttribute("src")).toBe(
      "/crests/borussia-dortmund.svg"
    );
    expect(foreign.querySelector(".dd-offer-sender .dd-sf")?.getAttribute("src")).toBe(
      "/flags/germany.svg"
    );
    expect(foreign.querySelector(".dd-sf")?.getAttribute("alt")).toBe("Niemcy");
    expect(foreign.querySelector(".dd-offer-sender")?.textContent).toContain("Borussia Dortmund");

    const portuguese = renderCard(
      offerOf("SPRZEDAZ", null, {
        clubId: "benfica",
        name: "Benfica",
        origin: "foreign",
      })
    );
    expect(portuguese.querySelector(".dd-sf")?.getAttribute("alt")).toBe("Portugalia");
  });

  test("the buyer's crest is looked up by clubId, not by its display name", () => {
    const card = renderCard(
      offerOf("SPRZEDAZ", null, {
        clubId: "legia-warszawa",
        name: "Klub o innej nazwie",
        origin: "domestic",
      })
    );
    expect(card.querySelector(".dd-offer-sender .dd-scr")?.getAttribute("src")).toBe(
      "/crests/legia-warszawa.svg"
    );
    expect(card.querySelector(".dd-offer-sender")?.textContent).toContain("Klub o innej nazwie");
  });

  test("our own crest is in the header only: not in the sender bar, not in the club line", () => {
    for (const type of ["PRZEDLUZENIE", "SPRZEDAZ"] as const) {
      expect(renderCard(offerOf(type, null)).querySelector("img"), type).toBeNull();
    }
    const formerOurs = renderCard(offerOf("WOLNY", "Lech"));
    expect(formerOurs.querySelector(".dd-offer-club img")).toBeNull();

    for (const [type, source] of [
      ["KUPNO", "Legia"],
      ["PANIC", "Legia"],
      ["WOLNY", "Cracovia"],
    ] as const) {
      const card = renderCard(offerOf(type, source));
      expect(card.querySelector(".dd-offer-sender img"), type).toBeNull();
    }
  });

  test("our own player's line states the tenure, on a sale as on an extension", () => {
    for (const type of ["SPRZEDAZ", "PRZEDLUZENIE"] as const) {
      for (const [since, line] of [
        [0, "w klubie od początku"],
        [3, "w klubie od 3. sezonu"],
      ] as const) {
        const offer = offerOf(type, null);
        const card = renderCard({ ...offer, zawodnik: { ...offer.zawodnik, wKlubieOd: since } });
        expect(card.querySelector(".dd-offer-club")?.textContent, type).toBe(line);
      }
    }
  });

  test("the club line carries the crest of the club it names, and only a known one", () => {
    const crest = (type: Offer["typ"], club: string | null) =>
      renderCard(offerOf(type, club)).querySelector(".dd-offer-club img")?.getAttribute("src");

    expect(crest("KUPNO", "Legia")).toBe("/crests/legia-warszawa.svg");
    expect(crest("KUPNO", "Klub Spoza Listy")).toBeUndefined();

    const free = renderCard(offerOf("WOLNY", "Cracovia")).querySelector(".dd-offer-club img");
    expect(free?.getAttribute("src")).toBe("/crests/cracovia.svg");
    expect(free?.previousSibling?.textContent).toBe("ostatnio ");
  });

  test("a known club's shirt carries its home colours and only a deterministic number", () => {
    const card = renderCard(offerOf("KUPNO", "Lech"));
    const kit = card.querySelector<HTMLElement>(".dd-player-kit")!;
    expect(kit.querySelector(".dd-kb")?.getAttribute("fill")).toBe(
      CLUB_VISUALS["lech-poznan"]!.homeKit!.bodyColor
    );
    expect(kit.classList.contains("is-light")).toBe(true);
    const number = kit.querySelector(".dd-kn")?.textContent ?? "";
    expect(number).toMatch(/^\d{1,2}$/);
    expect([...kit.querySelectorAll("text")].map((node) => node.textContent)).toEqual([number]);
  });

  test("the number comes from visible card data, not the hidden id or ceiling", () => {
    const a = renderCard(offerOf("KUPNO", "Lech"));
    const offerB = offerOf("KUPNO", "Lech");
    offerB.zawodnik = { ...offerB.zawodnik, id: "another-hidden-id", sufit: 60 };
    const b = renderCard(offerB);
    expect(
      a.querySelector(".dd-kn")?.textContent,
      "id and ceiling must not change the number"
    ).toBe(b.querySelector(".dd-kn")?.textContent);
  });

  test("a free agent keeps the plain grey shirt and an unknown club gets the neutral shirt", () => {
    const free = renderCard(offerOf("WOLNY", "Cracovia"));
    const freeKit = free.querySelector<HTMLElement>(".dd-player-kit")!;
    expect(freeKit.classList.contains("is-free-agent")).toBe(true);
    expect(freeKit.querySelector(".dd-kb")?.getAttribute("fill")).toBeNull();
    expect(freeKit.querySelector(".dd-kb")).not.toBeNull();
    expect(freeKit.querySelector(".dd-kn")).not.toBeNull();

    const unknown = renderCard(offerOf("KUPNO", "Klub Spoza Listy"));
    const unknownKit = unknown.querySelector<HTMLElement>(".dd-player-kit")!;
    expect(unknownKit.classList.contains("is-neutral")).toBe(true);
    expect(unknownKit.querySelector(".dd-kb")?.getAttribute("fill")).toBeNull();
  });

  test("every shirt pattern draws its second colour as a recognisable shape", () => {
    const cases = [
      ["Lech", "M9 0h3v32H9z", "#ffffff"],
      ["Jagiellonia", "M0 8h32v4H0z", "#ff0000"],
      ["Raków", "M16 0h16v32H16z", "#0000ff"],
      ["Odra", "M9 0h3v32H9z", "#ff0000"],
      ["Cagliari", "M16 0h16v32H16z", "#03214a"],
      ["Ajax", "M12 0h8v32h-8z", "#e30613"],
      ["Widzew", "M0 13h32v6H0z", "#ffffff"],
    ] as const;
    for (const [club, pathStart, fill] of cases) {
      const kit = renderCard(offerOf("KUPNO", club)).querySelector<HTMLElement>(".dd-player-kit")!;
      const pattern = kit.querySelector(".dd-kit-pattern");
      expect(pattern, club).not.toBeNull();
      expect(pattern?.getAttribute("fill"), club).toBe(fill);
      expect(pattern?.getAttribute("d"), club).toContain(pathStart);
    }
  });

  test("the shirt is flat, and a shirt without a club is light with dark print", () => {
    const known = renderCard(offerOf("KUPNO", "Lech"));
    expect(known.querySelector(".dd-player-kit linearGradient")).toBeNull();
    for (const card of [offerOf("WOLNY", "Cracovia"), offerOf("KUPNO", "Klub Spoza Listy")]) {
      const kit = renderCard(card).querySelector(".dd-player-kit");
      expect(kit?.classList.contains("is-dark")).toBe(true);
    }
  });

  test("a light body colour gets dark print, a dark one light print", () => {
    const darkBody = renderCard(offerOf("KUPNO", "Lech"));
    expect(darkBody.querySelector(".dd-player-kit")?.classList.contains("is-light")).toBe(true);
    const lightBody = renderCard(offerOf("KUPNO", "Cracovia"));
    expect(lightBody.querySelector(".dd-player-kit")?.classList.contains("is-dark")).toBe(true);
  });
});
