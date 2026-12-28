# Design system

Rules to consult when writing any UI component. They grew out of the mockups approved on 2026-08-09. This file is alive – if the code and this document diverge, the divergence has to be reported, not settled silently.

The August 2026 **mockups** were a signpost for the look, not a record of the state. The rules below say what to do in situations a mockup does not show. **When a mockup and the code diverge, the code and this document decide** (change of 2026-09-03): the mockups date from August and the code has moved ahead of them in at least two places – the „Kadra” [squad] block on the offer card and the metric names in the analyst report.

**Read this before touching `src/ui`.** The overriding rule is the hidden ceiling: its exact value does not reach the UI before the final screen, neither directly nor through a derived indicator.

## Typeface

**Figtree**, OFL licence, shipped with the game as `.woff2` files in `src/ui/fonts/`; the licence travels with the game as `public/licenses/figtree-OFL.txt`. Two subsets: `latin` and `latin-ext` – the second is required, without it there is no ą ć ę ł ń ś ź ż. About 30 KB in total.

Never `fonts.googleapis.com` or any other external host – the ban on fetching fonts from the network stands.

**The game draws the characters Figtree lacks** (the owner's decision of 2026-12-24: symbols look the same on every device). `↕ ▲ ▼ ≈ ▴ ▾ ✓ ✕ ★ ☆` are not in the Figtree files, so every phone took them from its own font, in a different shape and size. Their outlines are in `scripts/symbols/outlines.py`, `scripts/build-symbols-font.py` builds the font, and the result is in `src/ui/fonts/symbols.woff2` (the „Deadline Symbols” family in the same stack as Figtree). A new character in the game's text that is in none of these files will not pass the `tests/ui/font-coverage.test.ts` test: add it to the outlines and generate the font.

Weights: **400** for text, **700** for labels and emphasis within a sentence (also the surname in a squad drawer row), **800** for surnames on cards, numbers and titles. Nothing in between. An exception next to the rating (the owner's decision of 2026-12-24): the age on a tile and in the position report is **600**, and the rating change is **700**, so that both sides of the rating weigh the same to the eye. Likewise the age on the offer card is **600**, in the colour of its line (the owner's decision of 2026-12-24).

Metric names in the analyst report are **500** (the owner's decision of 2026-08-19, see the review below). Further exceptions (the owner's decision of 2026-12-26): **500** on the position lines of the offer card, the metric results and the metadata rows of the analyst report and on the `?` mark, and **600** on „wygasa” [expiring] in a squad drawer row and on the update button of the start screen.

All digits that stand in a column or change get `font-variant-numeric: tabular-nums`. Without it the seconds counter and the amounts jump.

**Tracking stays at zero** in running text. Negative tracking may be used only on large numbers and surnames (−0.02 to −0.04 em), where it really improves the word shape. Letter-spacing (0.09–0.13 em) only in uppercase section labels. The code goes further today, and the owner has not decided on it: negative tracking of −0.01 to −0.04 em also on headings and on the rating change, positive letter-spacing of 0.02–0.13 em on uppercase labels and badges and of 0.035–0.06 em on position codes.

## Palette

Three background layers and four meanings. **One colour = one meaning.** If a colour would have to say two things, a separate indicator is missing. The one exception is green (the owner's decision of 2026-12-26): besides „favourable” it also marks selection, the focus outline, the highlighted position, the player's own row in the table and the edge bars of the offered player.

### Surfaces

| Role | Value |
| --- | --- |
| Screen background | `#f2f4f6` |
| Card, panel, action bar | `#ffffff` |
| Background inside a card (amount blocks, sender strips) | `#f7f9fa` |
| Card border | `#dfe3e8` |
| Line inside a card | `#eff1f4` |

### Text

| Role | Value |
| --- | --- |
| Primary | `#0f1418` |
| Secondary | `#4d5763`, `#5a6470` |
| Faded, labels | `#7d8792`, `#8b939d`, `#98a1ab` |

### Meanings

| Meaning | Value | Where |
| --- | --- | --- |
| Favourable, income, closing action | `#0a7d45` | income rows in money summaries, rating 71+, primary button |
| Costly, loss, urgent pressure | `#c0362b` | cost rows in money summaries, negative forecast, rating ≤62, the seconds of the offer clock (its bar in the last 5 s) |
| Watch out | `#8a5d05` | rating 63–70, „wygasa” [expiring] in a squad drawer row |

The rating change uses **muted variants**, so that it does not compete with the rating itself: `#7fb99b` up, `#d69f98` down (even paler for reserves, `#8dc0a6` / `#dcaba5`).

### Offer card types – outside value semantics

The offer type label is not a rating, so it must not be painted with the meaning colours. The split follows the direction of the player's move:

| Type | Value |
| --- | --- |
| Purchase (comes in) | `#2f5fa8` |
| Sale (goes out) | `#7d4aa8` |
| Extension (stays) | `#0f6b74` |
| Free agent (no club) | `#6b7280` |

Outside the offer card there are two uses, and these colours appear nowhere else: the notification about a decision takes the colour of its offer type (the notification about a pass stays neutral), and the free-agent grey, mixed with white, fills a shirt without club colours.

### European competitions

`LM` `#1e4b9c`, `LE` `#8a5d05`, `LK` `#0a7d45`, relegation `#c0362b`. This is the only place where a colour means membership and not value – which is why it appears only as a small badge in the table, never in a sentence.

## Shape

Radii: **6 px** for small elements, **7–8 px** for tiles and pills, **9 px** for buttons and amount blocks, **10–12 px** for cards. Nothing larger.

**No shadows** except three, all on floating layers. The action bar casts one upwards (`0 -5px 14px rgba(15,20,24,.05)`), because it must be visible that content scrolls underneath it. The notification (`0 8px 20px`, 12%) and the help panel of `InfoPopover` (`0 6px 18px`, 12%) cast one downwards. The `box-shadow` of a marker on the percentile chart is a 1 px ring, not a shadow.

**No icons in the interface.** The only graphic marks in the control layer are characters of the game's fonts (see „Typeface”), such as the age carets, the confirmation tick, the stars and the chevron of „cała kadra ›”, and two small inline drawings: the back chevron of the squad drawer and the rating dots on the club selection screen. This rule concerns **interface iconography** and it stays: an arrow, a cog or a bin as a file does not get in, because the aesthetic of a transfer tool rests on typography, not on pictures.

**The ban on image files was lifted on 2026-09-03**, and **real crests, competition logos and flags came in on 2026-12-23** (the product owner's decision). The owner knowingly accepted the trademark risk: the game shows real club crests from `public/crests/`, competition logos from `public/competitions/` and country flags from `public/flags/`. Crests are no longer a drawn monogram or an SVG pasted into the markup – crests and logos go through `<img>` with an empty `alt=""` (the text name stands next to them), and the flag beside a foreign buyer has an `alt` with the Polish name of the country (see „Crests and shirts”).

What this does **not** change: **interface iconography** stays with the font. An arrow, a cog or a bin as a file still does not get in; image files are only club crests, flags and competition logos.

## Rules that carry game mechanics

Three things look like visual decisions but are the mechanics of hiding the ceiling. They must not be changed without checking them against the hidden ceiling rule:

1. **The potential arrow is computed only from the player's age and position** (the `peakStart`/`peakEnd` thresholds from `AGE_PROFILES`, different for each position): `▲` below `peakStart`, `≈` in the plateau range, `▼` above `peakEnd`. Never from the ceiling or from any quantity correlated with it – otherwise after one season it is visible who was a hit, and the whole lottery loses its point. The season form modifier does not enter the glyph either – showing it would turn the arrow into a predictive indicator.
2. **The rating colour is computed only from OVR**: ≤62 red, 63–70 amber, 71+ green. The one exception: an expiring contract makes the rating grey, on the tile and in the squad drawer row.
3. **The percentiles in the analyst report are observations of the player's current value, which the market may misjudge** (OVR + `marketEdge`, plus a separate `metricDelta` for each of the two metrics – both assess quality). `marketEdge` is constant, derived from the ID and the position profile, and independent of the ceiling, OVR and age. The displayed `value · percentile` is a deterministically rescaled observation via displayScale – not a new measurement, the same observation in a more accessible form. **The only permitted ceiling signal is the StaffOutlook for players below peak age**, which openly states a noisy target level together with a confidence that never depends on the drawn observation; the underlying percentile itself stays internal and never reaches the card. The one signal without noise is the guaranteed `high` (see the staff assessment below), which does depend on the hidden ceiling.

Consequence for the percentile chart: two markers on one 1–99 axis, **with no midpoint and no fill between them**. Both are quality observations of the same domain with separate metric deviations – they may confirm each other or diverge, but they are not estimates of the ceiling.

**One deliberate exception: OVR growth may be shown.** For an age below `peakStart` (which depends on position) `develop()` computes `ovr += (sufit − ovr) · los(0,26–0,42)` (that is, a random share between 0.26 and 0.42 of the gap to the ceiling), so the growth correlates with the distance to the ceiling. We show it for all players nevertheless – the product owner's decision of 2026-08-09. Reason: the player sees the OVR difference between seasons with their own eyes anyway, so the indicator reveals no new knowledge, it only saves mental arithmetic. The season form modifier adds one more, non-ceiling component to this same, already visible number – this is not a new leak, because form does not correlate with the ceiling in any way.

This is the **only** permitted departure. All other indicators derived from the ceiling (sorting by growth, a „grew the most” heading, any development ranking) remain a leak.

Development is computed **once per season**, in the `koniecSezonu` (end of season) step – not after a round. So the indicator shows the **change since the previous season**, and the legend has to say so outright. It is coloured only on the squad overview in the summer window; in the winter window and on every offer screen the same number is grey (the owner's decision of 2026-08-22). „Change since the previous round” would always be zero.

## HUD

Four numbers, never more (acceptance criterion 2). In the transfer window: **`kasa mln €` · `śr. płaca` · `prognoza` · `oferta`** [cash in million euros · average wage · forecast · offer counter].

Squad value, although it counts towards the legacy, **does not enter the window's HUD** – under the clock it changes no decision. Its place is on the end-of-season screen.

The club name and the European competitions stand above the HUD as **words**, so they do not break the limit.

## Layout

- Reference width **360 px**, no horizontal scrolling (acceptance criterion 8).
- **The header is not sticky.** The club bar and the HUD scroll with the content; only the action bar is sticky.
- **On mobile the action bar reacts to scrolling**: it hides on the way down, comes back on the way up and **always comes back at the end of the list**. This is the default on a compact viewport (narrower than 768 px or at most 600 px high); elsewhere the bar stays visible all the time, and the player can choose either in the settings (the owner's decision of 2026-09-18). With `prefers-reduced-motion: reduce` the mechanism is off and the bar stays put.
- **iPhone safe area** (2026-11-02): the page has `viewport-fit=cover`, and `.dd-root` keeps the content clear of the status bar and the screen notch. The bottom spacing of the action bar and the drawer is the bottom inset capped at 21 px, never less than the ordinary spacing: on an iPhone both buttons stand 21 px above the edge, in portrait and in landscape. The full inset (34 px in portrait) put the buttons clearly too high. A test in `tests/e2e/smoke.spec.ts` guards this (Chromium simulates the insets).
- On desktop the header and the action bar are centred panels at most 590 px wide, with a border and rounding on every edge except the one that touches the screen – they do not stretch across the whole window width.
- **The squad is formation lines** (goalkeeper, defence, midfield, attack), with as many tiles as the career's formation has, one of seven (`FORMACJE` in `src/data/positions.ts`). Tiles are of equal width and lines are centred relative to each other. Substitutes sit under the first starter of their position, each in a separate row, with no limit on their number.
- All horizontal lists (market anomalies) must be scrollable by **dragging with the mouse**, not only by a gesture – there will be desktop players too.

## Offer card

One grammar for all four types, in this order:

```text
sender strip: crest of the buying club on a sale (and a flag for a foreign one) + sentence (and possibly „?”) + clock
─────────────────────────────────────────
[shirt]  type · position (short code: ŚPD, ŚO, N)     „ocena” [rating] · change
         surname                                      rating (large number)
         player's club                                age
amount block
squad at this position  →  cała kadra › [full squad]
staff assessment – always present, semantics depend on age
analyst report – two metrics
```

**A card that replaced a purchase** (one the club cannot afford) has a „?” mark next to the sender sentence. Behind it: „Nie stać cię na zakup, więc zamiast niego ta oferta.” [You cannot afford a purchase, so here is this offer instead.] The sentence does not stand above the card and does not enlarge the strip (the owner's decision of 2026-12-24). The panel opens downwards, because the card clips whatever goes outside it.

**The top of the card has three columns** (the owner's decision of 2026-12-24): the shirt, who it is, and the two numbers for judging. The rating is large and in the colour of its band. Above it is the word „ocena” [rating], on one line with the offer type; below it the age with the arrow (the owner's decision of 2026-12-24). The rating change of one's own player stands next to the word „ocena”, not next to the number, because a two-digit change would stick out past the card edge there. At 340 px and narrower the surname is 23 px. The line under the surname is the club with its crest, and for a free agent „ostatnio X” [last at X] (the type label already says there is no club). On cards of one's own players the name of our club is not repeated: sale and extension show only the length of service (sale since 2026-12-24). The large number sits on the baseline of the surname, and the age on the baseline of the line below it, also at 340 px and narrower (2026-12-24).

**The „Kadra” [squad] block on the offer card** (as of 2026-08-20; **ahead of the 18 August mockup**). The whole block is one button that opens the drawer – the tiles are what the player aims at first, and earlier they did nothing. This is legal because a non-interactive `Tile` renders as phrasing content (a `<span>` with `<span>`s, without `<div>` and `<ul>`), and `role="group"` is not interactive, so no `nested-interactive` arises.

The block carries a preview of the position's tiles and two label–value rows in the same dotted grammar as the report metadata:

| row | content | notes |
| --- | --- | --- |
| `Głębia pozycji` [position depth] | `1 podstawowy · 1 zmiennik` [1 starter · 1 substitute] | **hidden in the UI**, left in the code – the tiles beside it say the same. It comes back after removing `hidden`, but also needs a CSS rule: `display: flex` beats the user agent's `[hidden]` |
| `Jakość pozycji` [position quality] | `dobra` / `średnia` / `słaba` [good / average / weak] | a rating from visible OVR: the average of the starters over all the formation's slots (when even one is missing, this part of the rating gives no points, so the position is `słaba`) against the average of our XI, plus the cover behind the best of them; Europe raises the depth requirement, because `squadRatings` then weighs the bench more heavily |
| `Status zawodnika po transferze` [player's status after the transfer] | `podstawowy` / `pierwszy zmiennik` / `drugi zmiennik` and so on [starter / first substitute / second substitute] | where the offered player would slot in **at his position**. The rows of the squad drawer use the same words (`positionRole`), so a substitute has one name everywhere (the product owner's decision of 2026-12-26). On a sale and extension offer the label reads `Obecny status zawodnika` [player's current status] – the same question from the other side |

The signal for opening is **`cała kadra ›`** [full squad], not `rozwiń` [expand]: nothing expands in place, a drawer with the whole formation slides in over the card. The chevron says „this leads further”, which is true.

The lines sit beside the tiles when they have room for it, and below them when they do not – the content's `flex-basis` decides, not a breakpoint. A tile is centred only when it is left alone on its own row.

- **The staff assessment** appears for every offer, with different semantics depending on the player's age. Below the position's `peakStart` it shows **potential** (outlook: `limited`/`leagueLevel`/`leadingLeague`/`aboveLeague` + confidence `high`/`medium`/`low`; `low` and `medium` are drawn from the years left to `peakStart`, never from the percentile, and confidence never drops from one season to the next; `high` is not drawn: it is granted when a gate on visible data is open (at most one season to `peakStart`, or three seasons observed) and the whole forecast range of peak OVR, which depends on the hidden ceiling, falls in one level). At `peakStart` or above it shows the **current level** (outlook depends on OVR, confidence always high). The label changes together with the semantics („Raport skauta (potencjał)” [scout's report (potential)] vs. „Raport trenera (obecny poziom)” [coach's report (current level)]). This is the only permitted ceiling signal for players below peak age; for players at or past `peakStart` this section does not reveal the ceiling, only the current assessment.
- **The analyst report** always appears as a separate section and contains two quality metrics with a sample size (`small`/`medium`/`large`). Both lines show `value · percentile` – a deterministically rescaled observation of the current domain (OVR + `marketEdge` and a separate `metricDelta` per metric). Never the ceiling.
- The analyst lines give the **value, not just the position in the distribution**.
- Amount block: two large numbers side by side, a bar for the share of cash, the market label, three consequences of the transaction with captions.
- The buttons explain what will happen **in plain language instead of percentages**. Every offer type has its own texts.

## Squad drawer

One container, two modes, one header. Entering from an offer card opens the **formation grid** with the offer's position highlighted; clicking a tile switches the drawer to a **list of the players at that position**. Entering from the squad review screen skips the first level – a tile opens the list straight away. The report expands **in place**, inside the list: list and report are one screen, because the player is meant to compare players with each other, not wander deeper.

The layout comes from production and there is one: handle → header (drag area) → content as the **only** scroller → exit button. No separate popup on mobile, two-column window on desktop or centred dialog is created for either entry path.

Four things that look like trifles and are not:

1. **Two controls, two different actions.** The back chevron in the header goes back one level and **leaves the drawer open**; the full-width button at the bottom **leaves the drawer** from any depth. They must not be merged: the drawer is an addition to the offer, the player's clock is ticking, and the sequence „first go back to the squad, then to the offer” is two taps instead of one. The arrow is hidden wherever there is no level to go back from.
2. **The exit button's caption depends on the entry:** `Wróć do oferty` [Back to the offer] from an offer card, `Zamknij` [Close] from the squad review screen – there is no offer to return to there. The caption changes, not the presence: the button is visible in both modes and **outside the scroll area**, so that it does not drift away with a long list on a short screen.
3. **There is one header and it stays the drag area.** A second header in the content area renders as a card floating on the drawer's own background, with double rounding and a double background. Moving the handle into the scrolled content would kill the close gesture exactly when the report is long.
4. **On every opening all rows are collapsed.** The drawer does not remember who was expanded before – neither after closing and reopening, nor after going back to the grid with the arrow and entering again. A tile picks the position, never the expansion. **One exception:** a position filled by exactly one player opens with his report already expanded – there is nobody to choose between, so the choice is the whole interaction, and making it by hand is work with no content. Two or more start collapsed.

Expanding a row scrolls the list so that the report is visible, leaving a few pixels of breathing room above it – **less than the gap between cards**, so that it fits in the gap instead of pulling the bottom edge of the previous card back in; that would look like a missed scroll, not a margin. A report taller than the list aligns to **its own top**, so that reading starts at the beginning and not in the middle of a metric. Scrolling is instant, never animated – it happens on every expansion and an animation would clash with `prefers-reduced-motion`.

In the drawer **exactly one container** scrolls: the content. The report list must not be a second one – two nested ones give two bars side by side and make it a lottery which of them a gesture moves. The code that scrolls to the expanded row must **find** the actual scroller, not assume that it is the list.

**The age glyph in a row stays muted and must not be called „potential”.** It is computed only from age and position; colouring it would break the rule „one colour = one meaning”, because a green `▼` would read as good news about a player past his peak. Where the change is coloured, the colour is carried by the numeric rating change, because that is a measured difference and not a label.

## Marks beside the rating

The strokes of `≈` are as thick as the minus sign at the weight of the age beside it (600), and `✓` is as thick as the `✕` beside it (outlines in `scripts/symbols/outlines.py`).

Next to the rating stands the change: `+3`, `−2`, `↕0` (no change) or `↕?` (no data) – the owner's decision of 2026-12-24. The dot that used to stand before `0` and `?` is gone.

- **One shape for the age marks and the change mark** (decision of 2026-12-24): an open caret with arms 25 degrees off the vertical. The age marks `▲` and `▼` are single carets; `↕` is a caret up above a caret down with no shaft. The characters in the text stay the same, only their outlines in the symbols font changed.
- **`↕`** is exactly as tall as the digit “0” beside it, including the overshoot under the baseline, and is spaced like the plus in `+3`. This comes from the outline (its height and side bearings), not from CSS.
- **The bottom row of a tile** (substitute) has a gap between the rating and the change of 1.5 px instead of 2 px: its number is smaller, and there should be roughly the same room on both sides of it.
- **Marks beside an age** (`▲ ▼ ≈ ·`) are set at 5/6 of the age's type size beside every age in the game: the squad tile (both rows), the position report and the offer card. A caret is about 0.64 of the height of the age digits and 0.85 of its own height wide. On a tile it stands about 1.3 px from the age; before an age starting with “1” the gap is about 0.8 px larger, which is the side space of that digit.
- **One stroke per glyph.** A glyph has one outline, so its stroke scales with its type size: on larger text (offer card age, legend) it is thicker in pixels than on a tile.
- **One faded grey** (`--text-faint`): every age mark, the `↕` mark and every age text on squad tiles, position report rows and the offer card header, and the signs quoted in the legend under the squad (the legend's words keep their colour). `+N` and `−N` keep their green and red where the change is coloured. This grey is below 3:1 on white (2.37:1 on the darkest surface). That is accepted for these signs and ages by an explicit decision of 2026-12-24.

`tests/e2e/inline-marks.spec.ts` guards this, measuring pixels in Chromium and WebKit.

## Crests and shirts

**The shirt is flat**, without shading, with a small number and black trim on light kits without a second or sleeve colour. The kit of a player without a club is light grey (the owner's decisions of 2026-12-24).

**A mark within a line of text** (the crest next to the club name under the surname, the cup mark in the header) is 12 px, and its centre lies between the centre of the capitals and of the lowercase letters: centred on the capitals alone it read as too high on an iPhone (the owner's remark of 2026-12-24).

**Crests are real files** from `public/crests/<clubId>.svg|png` (all 60 clubs of the three populations: Ekstraklasa, the first division pool and foreign clubs). They render through `<img>` in `ClubHeading` (26 × 29 px in the header, since 2026-12-24), in `ClubBadge` on the club selection screen, in `SenderClubMark` in the offer card's sender strip (`dd-offer-sender`) for the club that wants to buy, and in the line under the surname for the club a player comes from. The monogram disappeared from the screens together with the provisional `PROVISIONAL_CLUB_ACCENT`; there is no drawn crest and no two letters inside any more. The sender strip of an agent's offer (purchase or free agent) has no crest. **One's own crest is not repeated** (the owner's decision of 2026-12-24): it is in the header, so it is neither in the extension strip nor in the line under the surname.

**The club list draws its crests from thumbnails** (the owner's decision of 2026-12-28): at 20 px on a laptop screen the detailed crests, Raków's most of all, smeared. `public/crests/list/<clubId>-<20|25|30>.png` are reduced and sharpened copies for screen densities 1, 1.25 and 1.5, chosen by a `<picture>` source (`listCrestSrcSet`, `LIST_CREST_MEDIA`); they are drawn pixel for pixel (`image-rendering: pixelated`), because a row between two pixels blurred them. Any other density draws the full crest, also when browser zoom changes it. The box stays 20 px and the crest is not simplified, both by the same decision. After changing a league crest run `pnpm crests:thumbnails`; a test fails until then.

**Flags stand next to a foreign club** everywhere it is shown as a buyer: in the sender strip of a sale card next to the crest and the name. The flag has an `alt` with the Polish name of the country (for example „Niemcy” [Germany]), because the sentence beside it names the club, not the country; the club name remains the text of the sentence. **Competition logos** stand next to the name of a competition, today in two places: in the club header next to the cup name (`EUROPEAN_CUP_LOGOS`) and next to the league name above the table. They are bare marks without lettering, at the height of the text beside them (12–14 px), because the name stands in the text. The cup badges in the table stay textual: a dark mark on a coloured badge is unreadable and raises the rows. The text of the competition name never disappears – a picture never carries the information alone.

**The shirt (`PlayerKit` in `offer-card.tsx`)** takes the home kit of the club the player is at: body colour, pattern, second colour and sleeve colour from `src/data/club-visuals.ts`. The club of a purchase/panic offer comes from `sourceClub`, and of a sale and extension from the current club; names are resolved by `clubIdForName`. The shirt carries **only the number**: the surname was unreadable at this size, and it stands beside it as the card heading (the owner's decision of 2026-12-24). The number is decoration, deterministically derived from data visible on the card (rating, age, surname) – never from `id`, the ceiling or the RNG.

**Colours and readability.** The shirt colours are real, not muted. The number (and the collar and cuffs of a shirt without a second or sleeve colour) gets light or dark ink according to the relative luminance of the body colour (`accentOutlineTone` in `src/ui/contrast-tone.ts`): light colours get dark text, dark ones light text. An outline with `paint-order` keeps the lettering readable on a pattern too. **A free agent** has a plain grey shirt and a strip without a crest – he plays nowhere. A club without a confirmed kit (or an unknown one) gets a neutral shirt without club colours.

The shirt appears **only where a specific player is meant**. In the squad view it would be noise.

### Club colours – data model (2026-12-23)

**The data lives in `src/data/club-visuals.ts`**, in a single table keyed by `clubId`, covering all three populations. The runtime record carries only what the UI reads: `crest` (path of the crest file), `homeKit` (body colour as hex, optional pattern, second colour and sleeve colour) and `country` only for foreign clubs. Away kits, `sourceUrl`, `accessedOn` (`2026-12-23`) and `patternSource` live in `src/data/club-visual-sources.ts`, which the UI does not import; tests check the provenance of every pattern and every away kit. The sources are the infoboxes of Wikipedia articles (English first: it has patterns and sleeves, the Polish one fills the gaps) and the `Kit_body` images read from them.

**The pattern is a small closed set:** `vertical-stripes`, `hoops`, `halves`, `center-stripe`, `chest-band`. A plain shirt has no pattern (`plain` does not exist as a value). **A fact the documentation does not confirm is not guessed:** a missing pattern, second colour, sleeve or whole kit means the field is omitted, not filled with an invented value. A second colour without a pattern is not stored: the body of the shirt would not show it. Missing away kits are simply omitted. Away kits are data only for now – no screen draws them.

**Colours come from one source, not from the league files.** `clubs.ts`, `first-division.ts` and `foreign-clubs.ts` keep their shapes; the shared table `club-visuals.ts` is the only place where crests, colours and countries live. A test enforces exactly one record for every club of every population and the existence of every crest path on disk.

**Text always next to the picture.** A crest and a logo are decoration with `alt=""`, and the name of the club or competition stands in the text beside them; a flag has an `alt` with the Polish name of the country, because the country does not appear in the sentence beside it. Thanks to this, WCAG 1.4.1 („colour is not the only carrier”) and image accessibility do not rest on a picture. Club colours do not pass to text outside the shirt: the club name and the numbers of the selection screen stay on the system palette.

## Language

- Amounts in **mln €** [million euros], Polish decimal comma, non-breaking space before the unit (`1,25&nbsp;mln&nbsp;€`), so that an amount does not break at the end of a line.
- **En dashes** (`–`), not em dashes.
- Ordinal numbers with a full stop: „sezon 5.” [season 5], „Transfery sezonu 3.” [Transfers of season 3].
- Address the player in **lower case**: „twojego zawodnika” [your player], not „Twojego”. It is a game, not correspondence.
- Positions on offer cards as **short codes** (`ŚPD`, `ŚO`), full names only where there is room.
- Names of market states in the summary: **nadpodaż / niedobór** [oversupply / shortage]. The description must not promise that someone will come for a player – a shortage **raises the chance**, it does not guarantee.
- **The market line of an offer card says what the market does on that card** (the owner's decision of 2026-12-28, `marketLabel` in `src/ui/components/offer-card.tsx`). On a purchase and a sale it multiplies the fee (×0.78 in an oversupply, ×1.4 in a shortage): **niskie ceny / zwykłe ceny / wysokie ceny** [low / usual / high prices], the same words on both, with the colour saying whether that is good for the player. On a free agent, an extension and a panic purchase it moves no amount, only the risk of losing a haggle: **łatwiejsze negocjacje / trudniejsze negocjacje** [easier / harder negotiations], and no line when the market is calm. The earlier words changed with the side („zawyżona”, „korzystna”), so the player had to guess whose side they meant, and they claimed a price effect where there is none.

## Explanatory popover (`InfoPopover`, 2026-08-26)

A shared, reusable component `src/ui/components/info-popover.tsx`: a small `?` that explains the rule stated next to it. It is used by the confidence row in the staff assessment, every canonical metric name in the analyst report, the forecast in the number bar and the sender sentence on a card that replaced a purchase. A metric keeps its English name, but the panel text is in Polish and explains the definition, unit and direction of the result. Every further report row that states a rule instead of a number must use the same component; a second hand-written copy would drift exactly on what is easiest to break – touch handling and the accessible wiring.

**What the component owns:** opening with a mouse (hover), a keyboard (focus) and **one** tap; closing by moving the mouse away, losing focus, `Escape`, a second tap and **any pointer outside it** (which includes switching to another player's report); `aria-describedby`.

**Width.** The panel has the width of its text (`width: max-content`), not of the whole row – `right: 0` gave a four-word explanation the same box as a four-line one. It is limited by `max-width: 100%` computed against a **container with `position: relative`**, chosen by the caller; for the staff assessment this is `.dd-staff-confidence`, and for a metric `.dd-analyst-metric`, that is, the whole row it belongs to. The choice of container is the point: no `max-width` computed from the viewport is enough, because the overflow happens relative to an element much narrower than the viewport. The one exception is the forecast in the number bar: its panel is right-aligned (`align="right"`) and wider than its column, at most 220 px.

**Horizontal position.** The panel is **centred on the `?` mark and clamped to the row**. The pure `popoverLeft` (`src/ui/components/info-popover.tsx`) computes it: `triggerCentre − panelWidth / 2`, then a clamp to the range from zero to `rowWidth − panelWidth`. Centring alone, without the clamp, was the original cause of the panel going outside the card – the mark stands at the end of a label that often runs up to the right edge.

Measured: at 1070 px a short explanation hits the middle of the mark to the pixel, and a long one is clamped by 16 px. At 360 px the clamp almost always wins, because a 267-pixel panel will not fit centred under the mark in a 292-pixel row – and this is intended, because fitting inside the card matters more than symmetry. The arithmetic is pure and pinned by a unit test, because jsdom has no layout engine: any assertion about real position would be empty there.

**Touch: one tap, not two.** For a finger the panel is opened and closed by `click`. It is the only event that lands on the button even when the finger comes down just next to the mark: `pointerdown` then goes to the neighbouring text, and Safari does not give focus to a tapped button. Whether a click should close is decided by the state at the moment of pressing (`pointerdown` on `document`), because where a tap does give focus, `focus` opens the panel before `click`. A mouse opens by hover and does not close by clicking. A click without a press (`detail === 0`: keyboard, screen reader) only opens, so it does not read the state stored by an earlier touch elsewhere. The touch area of the mark is 25 px (`::after`), although the mark itself is 13 px.

**Animation.** The panel never leaves the DOM and is **never hidden from a screen reader** – it fades by `opacity` alone (160 ms, plus a 3 px slide up), and becomes inert through `pointer-events: none`. So `aria-describedby` resolves in both states and there is something to animate. `prefers-reduced-motion: reduce` turns off both.

**Placement.** The `?` stands **in the text flow**, right after the words it explains (`display: inline-flex; vertical-align: middle`). As a flex sibling it was centred vertically against the whole two-line label block and came away from the text. The circle is raised by 0.75 px, so that like a crest in a line it sits between the lowercase and the capitals. The mark never moves to the next line alone: where a row can wrap, the caller passes the words in `after`, and the component ties the last of them to the mark (`.dd-info-popover-tail`). The confidence row also keeps a dot leader at least 24 px long.

**Centring the glyph inside the circle.** Button 13 px, `font-size: 8.5px`, `font-weight: 500`; the inner `span` has `display: block` and `line-height: 1` – and **no optical correction**, which is the result of a measurement, not an oversight. Measured in Figtree at 400 px (at 8.5 px Chrome rounds metrics to integers): the font box is 380 above the baseline and 100 below, and `?` inks from 287.5 above to 6.25 below – the ink centre falls 140.6 above the baseline against 140 for the box. Six tenths of a pixel at 400 px is 0.0016 em, that is, nothing. `display: block` with `line-height: 1` is a necessary condition: it hands flex a box whose centre is the centre of the font. Without either of these declarations the button falls back to the inherited `line-height: 1.4` and the glyph drifts. There is no horizontal correction either – the two side bearings of `?` differ by 0.05 px. Because the correction follows from the font metrics and not from a manual nudge, it holds the same on a phone and on a desktop: the measured deviation of the ink centre from the circle centre is **−0.013 px vertically and 0.000 px horizontally** at 360 px and at 1280 px.

### Exact confidence explanation texts

In `src/ui/components/staff-confidence-help.tsx`, in order of precedence:

1. **First observation** – only when `focus === "potential"`, `confidence !== "high"` and `isFirstObservation`: „Sztab dopiero zbiera obserwacje o zawodniku, dlatego nie wystawia jeszcze raportu z wysoką pewnością.” [The staff are only just gathering observations of the player, so they do not yet issue a high-confidence report.] It does not show in `current` or with a guaranteed `high`.
2. `low` – „Ten raport może się jeszcze wyraźnie zmienić.” [This report may still change noticeably.]
3. `medium` – „Ten raport może się jeszcze zmienić. Zawsze dogoni jednak to, co zawodnik pokaże na boisku.” [This report may still change. It will, however, always catch up with what the player shows on the pitch.]

   With no number of levels (the owner's decision of 2026-10-22). The limit from the remembered confidence (`MAX_OUTLOOK_STEPS` in `src/logic/staff-assessment.ts`) is bypassed by three paths: the guaranteed `high`, the floor from visible OVR and the switch to `focus: current` in the `peakStart` season, so the promise „at most one level” could be false. The floor is the only promise the engine always keeps, and the `medium` text states it.
4. **`high` on a band boundary** – three texts chosen by the pure `staffOutlookBoundaryReason(assessment, currentOvr)` (`currentUp`, `currentDown`, `potentialFloorUp`). The component **does not compute thresholds** and does not decide the floor; it receives only a finished assessment and the visible OVR, never a `Player`. The warning appears only when an OVR change of **exactly one point** would change the visible category – mere closeness to a boundary is not enough. In `potential` it is additionally required that the forecast sits exactly on the floor today; a drop in OVR does not lower a frozen forecast, so it gets no analogous warning.
5. `high` in `potential` away from a boundary – „Sztab traktuje ten raport jako stabilny.” [The staff treat this report as stable.]
6. `high` in `current` away from a boundary – „Raport opisuje widoczny obecny poziom zawodnika.” [The report describes the player's visible current level.]

**None of these texts uses the word „ocena”** [rating/assessment]. The offer card labels OVR „ocena” [rating], so „ocena” in the explanation of a scout report reads as the number beside it, and not as the stars and the text description that are meant. We say „ten raport” [this report] – the same words that stand in the section header („Raport trenera (potencjał)” [Coach's report (potential)]). The test `tests/ui/staff-confidence-help.test.tsx` keeps the word from coming back.

The boundary texts teach **where the seasonal OVR change comes from** – the team's result against expectations and a place in the starting squad or rotation, and for a drop also age. „Podstawowy skład lub rotacja” [starting squad or rotation] corresponds exactly to the `played` set in `ageSquad`; the engine does not track minutes, so the tooltip does not pretend to know them. None of the texts gives a band threshold, a range, the ceiling or the exact target OVR.

## Contract with the tests

`data-dd-action` on buttons is a **public contract** with `tests/ui/dom-parity.test.ts` and `tests/e2e/smoke.spec.ts`. New ones may be added; existing ones must not be changed or removed without updating both tests in the same commit. Renaming one fails a test for a reason unrelated to a regression.

## Accessibility

- A visible `:focus-visible` state on every interactive element.
- Text contrast at least 4.5:1, UI elements at least 3:1. **The palette above does not meet this today and knows it** – measured 2026-08-17, eight tokens in 7.5–12.5 px text: `--trend-reserve-negative` 1.83:1, `--trend-reserve-positive` 1.86:1, `--trend-positive` 2.04:1, `--trend-negative` 2.05:1, `--text-faint` 2.37:1, `--text-label` 2.82:1, `--text-muted` 3.31:1, `--text-caption` 4.21:1. The „Faded, labels” row in the palette table (`#7d8792`, `#8b939d`, `#98a1ab`) is the source of part of this gap: none of these three values reaches 4.5:1 on white. **The trend colours are the worst, though** – the seasonal OVR change on a player tile. It is not decoration but information given as text, so 4.5:1 applies, not 3:1; the light greens and reds of this range (73–78% lightness) have no chance of passing and need rethinking together with the rest of the tile, not just darkening. The threshold requires a lightness of ≤54.4%, so meeting it merges all four into one shade next to `--text-meta` and removes the hierarchy of fading – it is not a fix of a single token. The numbers are pinned by `tests/ui/palette-contrast.test.ts` and **may only go up**; `pnpm lint` and `tests/e2e/a11y.spec.ts` guard the rest of accessibility.
- **The offer card meets this threshold**, although the same texts elsewhere do not yet: it gets the lightest existing token that gives 4.5:1 on its background (`--text-caption` on white, `--text-meta` on `--surface-inset`). Texts shared with the squad drawer darken only within `.dd-offer-card`. Deliberately left below the threshold: the age and the marks beside it, the rating change marks and two decorations that repeat what stands next to them (the stars of the staff report and the number on the shirt). `tests/e2e/offer-card-contrast.spec.ts` guards this.
- `prefers-reduced-motion: reduce` turns off the clock animation and the hiding of the action bar.
- Colour never carries information alone – a rating comes with a number, competitions with an abbreviation, an OVR change with a sign.

## Review 2026-08-19: Product owner's decisions

The owner reviewed the working UI layer and required the following changes:

- **Emphasis on the percentile instead of the metric name.** Metric names in analyst reports go back to normal weight (500), and the percentile (`25. percentyl` [25th percentile]) stays bold (800). This changes the visual hierarchy – the observation (percentile) is now in the foreground, the metric name is context.
- **Larger metadata text.** The rows „Percentyle na tle…” [Percentiles against…], „Poziom klubu…” [Level of the club…], „Wielkość próby…” [Sample size…] went from 9px to 10px. Requirement: keep at least 4.5:1 contrast on `--text-secondary`.
- **Decorative separators between the metric name and value.** Leaders of small, low-contrast dots between the metric and the percentile (CSS, `::after` on `.dd-metric-name`), degrading gracefully on narrow screens when there is no room.
- **No more marker offsets.** The previous tactic – moving the second marker up when two percentiles were ≤5 points apart – is replaced by distinction through shape (`circle` vs `diamond`) and a clear outline (white `border` + `box-shadow` on the edge). This means the markers may now overlap, but they are told apart by shape and ring, not by position. The `.has-close-markers` and `.is-offset` mechanism is removed completely.

Change no. 3 (leaders) is purely decorative – accessibility does not change. Changes 1–2 and 4 do not break the hidden ceiling or any of the other rules.

## Review 2026-08-19: Change of the grammar of the scout/coach report headers

The four section headers of the staff assessment changed from the form „{typ} według {źródła}” [{type} according to {source}] to „Raport {źródła} ({typ})” [{source}'s report ({type})]:

| focus | source | old | new |
| --- | --- | --- | --- |
| potential | scout | Potencjał według skauta [Potential according to the scout] | Raport skauta (potencjał) [Scout's report (potential)] |
| current | scout | Obecny poziom według skauta [Current level according to the scout] | Raport skauta (obecny poziom) [Scout's report (current level)] |
| potential | coach | Potencjał według trenera [Potential according to the coach] | Raport trenera (potencjał) [Coach's report (potential)] |
| current | coach | Obecny poziom według trenera [Current level according to the coach] | Raport trenera (obecny poziom) [Coach's report (current level)] |

The change is purely terminological and does not touch behaviour.

## Review 2026-08-19: Further refinements of the analyst report

The product owner required four small but significant changes in the UI layer of the analyst report:

1. **Leader colour – change from `--border-subtle` to `--border-card`.** The dotted leader filling the gap between the metric name and the percentile was too pale. It changed to one step darker. The same leader also appears between the report title (`Raport analityka` [Analyst report]) and the number of minutes (`2310 min`) – painted by the same rule, declared once, but as a separate element `.dd-analyst-leader`, not a pseudo-element (reason in point 2 below).

2. **Leader in the analyst report header.** Before, the text and the number of minutes were pushed together on one line with no separator. Now the header is a flex container, and a leader fills the gap. **Note:** in the header the leader must be a separate element (`<span class="dd-analyst-leader">`), not a pseudo-element on the label span – a pseudo-element of such a span is not a flex item of this row, so `flex: 1 1 auto` on it does not work and the dots do not render at all. This error happened twice, first in the metric rows, then in the header. In the metric rows a pseudo-element is correct, because `.dd-metric-name` itself is the flex container.

3. **Smaller gaps around the percentile chart (evidence rail).** Before, `.dd-evidence-rail { margin: 8px 0 0; padding-top: 9px }` and `.dd-analyst-metadata { margin-top: 12px; padding-top: 9px }`. Changed to `{ margin: 4px 0 0; padding-top: 5px }` for the rail and `{ margin-top: 6px; padding-top: 5px }` for the metadata. The chart now sits closer to the metric rows above and closer to the metadata below, but the three groups (metrics → rail → metadata) are still visually distinct thanks to the spacing alone – there are no separator lines. The ends of the chart (`1` and `99`) were adjusted so that they do not get cut off.

4. **Emphasis in the three metadata rows** first moved from the labels to the values, and in the end **disappeared altogether** – see the entry „Two-column report layout…” below, which is the binding one.

None of these changes affects the mechanics, accessibility or the safety of the ceiling.

## Review 2026-08-19: Percentile axis scale and glyph placement

1. **The ends of the axis are `1` and `99`, never `0` or `100`.** A percentile is a position in a distribution, so neither `0` nor `100` is attainable: a player cannot be worse or better than himself. The `1/99` captions are also the convention of the analytics providers from whom the catalogue takes its canonical metric names (StatsBomb, Opta, Wyscout) – since the names stay in English as an educational element, the scale should read the same as theirs. The generator draws from `[3, 99]` anyway, so `99` is really attainable, and `1` is the honest floor of the reference scale itself, not of the range of this particular draw. This replaces the earlier `0/99` axis wording.

2. **The metric glyph is raised optically by `position: relative; top: -1px`, never by `align-self: center`.** An empty little square aligned to the baseline sits below the optical centre of the text and looks as if it had dropped, so it has to be raised – but only visually, without affecting layout. `align-self: center` takes the glyph out of baseline alignment, so the baseline of the whole row is taken over by the text span; the row shifts, the card changes height, and at 360×800 the card exceeds the screen by so little that the page no longer scrolls enough for the action bar to manage to hide. This is not theoretical: this change broke the e2e test `keeps the offer card and action bar usable at 360 px` and reproduced deterministically. `position`/`top` does not move the layout.

## Review 2026-08-19: Two-column report layout, stars and wording

This entry is **binding** for everything concerning the reports on the offer card – if any of the older entries above says otherwise, this one decides.

1. **All rows of both reports have the same grammar: label on the left, dotted leader, value on the right.** This covers the analyst report header (`Raport analityka` … `1202 min`), both rows of the staff assessment and the three metadata rows. The leader is always empty (`content: ""` or an empty `<span>`) and painted with a repeating `linear-gradient` (one pixel in every four) on `--border-card`; the paint rules are declared **once**, in one selector list. Never with characters – some screen readers read generated content, and a string of dots then turns into gibberish.

   **The leader must be a separate element wherever the row itself is the flex container.** A pseudo-element on a child span is not a flex item of that row, so `flex: 1 1 auto` on it does not work and the dots do not render at all. The same error happened **three times**. The exception is `.dd-metric-name::after`, because `.dd-metric-name` itself is the flex container.

2. **The three metadata rows have no emphasis.** Neither labels nor values are bold. Earlier entries describing bold labels, and then bold values, are **out of date**. The sample size row has the label `Wielkość próby minutowej` [size of the minutes sample] and states only the grade (`mała` / `średnia` / `duża` [small / medium / large]) – the word „próba” [sample] is already in the label, and „minutowej” [of minutes] says outright what the sample is about – the former sentence about the metrics possibly contradicting each other drew a conclusion for the player and cost a row at 360 px.

3. **The staff assessment gets stars on the right:** four grades for the level (in the text colour), three for confidence (greyed out). They are **decoration** – `aria-hidden`, and the meaning is carried by the adjacent texts, which state the same anyway. They may be derived only from `staffAssessment.outlook` and `staffAssessment.confidence`; never from the ceiling, `marketEdge` or a percentile.

4. **The levels name the player, not a place in the table:** `Zawodnik niższej ligi` [lower-league player] · `Przeciętny ligowiec` [average top-flight player] · `Czołowy ligowiec` [leading top-flight player] · `Klasa europejska` [European class]. They deliberately **do not** repeat the wording of the club level (`dół ligi` / `środek ligi` / `czołówka ligi` [bottom / middle / top of the league]), which stands three rows below and is about something completely different – the same words in both places would read as a rating of the player, which is the confusion to avoid with the club line.

5. **Confidence speaks of reliability, not of agreement:** `obserwacje są wiarygodne` / `nie są w pełni wiarygodne` / `są mało wiarygodne` [observations are reliable / are not fully reliable / are barely reliable]. There is one observation behind the outlook, so „spójne” [consistent] suggested an agreement between readings that does not exist – confidence is the width of the noise.

6. **The comparison group `attackingMidfielder` is `ofensywnej pomocy`** [attacking midfield]. The full „ofensywnych pomocników i skrzydłowych” [attacking midfielders and wingers] was correct, but the longest of six. Splitting the group in two **is out of the question without a retrace**: the group name goes into the seed `deriveSeed(id, grupa, …)`, which determines the metric set and `marketEdge`, and the edge changes match ratings.

7. **The report names no period.** The percentile row reads `<position group> ligi` [... of the league] (decided 2026-12-26), because the longer phrase left the report at 320 px.

8. **The change history on the start screen is collapsed by default** to the newest version, with a button stating the number of hidden ones. The button looks like another changelog line, not like a control: no border or background, in the colour and size of the notes, with a `▾`/`▴` arrow (the arrow itself `aria-hidden`). The state is not kept. Consecutive versions that have only the note „Drobne poprawki techniczne.” [Minor technical fixes.] stand in one row with the version range („v0.37.3–0.37.13”) and dates („2026-11-14–15”); the data in `src/data/changelog.json` stays separate for each version (the owner's decision of 2026-11-15). The game fetches the older rows only after the button is pressed: meanwhile „Wczytuję starsze wersje…” [Loading older versions…] stands under the list, and after a failed attempt (also when the response does not arrive in time) „Nie udało się wczytać starszych wersji. Jeśli to się powtarza, odśwież stronę.” [Could not load older versions. If this keeps happening, refresh the page.], and the same button then reads „Spróbuj ponownie” [Try again], so the focus stays put.

9. **The two quality metrics say two different things.** Each gets a permanent `metricDelta` from `[-20, 20]` pp relative to the common base of the domain, derived from the player ID and the metric ID. Before, both observed one number and differed only by noise: measured correlation `0.86`, and `0.94` with a large sample. So the second line could not contradict the first – and since it could not contradict it, its agreement with the first meant nothing. The radius `20` was chosen by measurement on 12,000 players: the median spread of a pair grows from 9 to 11 pp, but the share of pairs diverging by 25 pp or more grows from `6.7%` to `16.7%` – agreement remains the typical case, and a clear divergence stops being a rarity. `metricDelta` is **a presentation layer only**: the engine still reads `marketEdge`, so the change needed no golden master retrace. The seed does not touch the ceiling or anything correlated with it.

10. **The card names the club the player comes from.** `KUPNO` (purchase) and `PANIC` show the name instead of `Klub nieujawniony` [undisclosed club], and a free agent `ostatnio <klub>` [last at the club named]. The name and level in the line `Poziom klubu, w którym występuje/występował` [level of the club he plays/played at] come **from the same club, chosen once** (`externalAnalystContext`), so they cannot point to two different places. The choice was already deterministic – the change only adds the name, does not touch the main RNG and does not change the golden master trace. `SPRZEDAZ` (sale) and `PRZEDLUZENIE` (extension) have `sourceClub: null`, because the player is already ours. Reading it on the card tolerates a missing field: a game saved before this change resumes without it, and `ENGINE_REVISION` does not go up, so such a save still loads.

11. **The three metadata rows say outright what we compare with** (2026-08-20). The percentile row reads `<position group> ligi`: without „ligi” [of the league] the comparison group could be read as the player's own club, which changes the meaning of the number. The sample row has the label `Wielkość próby minutowej` and the value `mała` / `średnia` / `duża`: the noun used to stand on both sides of the leader, and „minutowej” names what the sample is about. The values of all three rows stay **lower case** – they are completions of the label, not independent sentences.

12. **Metric names stay on one line with an ellipsis, with no space before it** (decided 2026-12-26). This is a one-line clamp, because `text-overflow` leaves that space when the cut falls between two words; Chromium may still cut inside a word. A cut name leaves some blank before `?`. Below 340 px the full name wraps instead: `?` follows the last word, the marker stays on the first line, the value and the leader stand on the last one.

## Squad eviction confirmation (2026-08-27)

A transfer that overfills a position releases a current player. Until 2026-08-27 this happened silently – the player accepted the offer and only then discovered that someone was missing. The overlay asks first and names the specific player.

**Exact wording.** Strip: `LICZEBNOŚĆ KADRY` [squad size]. Title: `Limit zawodników na <POZ> został osiągnięty` [The player limit at this position has been reached]. Introduction, shared by `Bierz` [Take it] and `Targuj się` [Haggle]: `W celu finalizacji transferu musielibyśmy zwolnić jednego zawodnika:` [To complete the transfer we would have to release one player:]. Then two rows: `DOŁĄCZY` [will join] with the name, OVR and age of the offered player, and `ODEJDZIE` [will leave] with the same data of the released player. Question: `Czy chcesz kontynuować?` [Do you want to continue?]. Buttons: `Wróć do oferty` [Back to the offer] and, respectively, `Potwierdź transfer` [Confirm transfer] / `Rozpocznij negocjacje` [Start negotiations].

**Behaviour.** The initial focus is on the safe `Wróć do oferty`, so that an accidental Enter returns to the offer instead of releasing a player; cancelling returns focus to the button that opened the overlay. Escape and a click on the backdrop cancel. Escape belongs to the open overlay, not to the current focus target, which is why `document` listens for it and it also works after clicking non-interactive text. Tab cycles between the two buttons and does not leave the overlay.

**The timer runs under the overlay.** This is one step of the same decision under time pressure, not a pause – the overlay grants no free seconds. An offer that expires meanwhile voids the confirmation, and the player then sees only the ordinary message that time is up, never a false „bought”.

**`data-dd-action="eksmisja-kontynuuj"` and `eksmisja-anuluj` are a public contract** on a par with the others – a change requires updating `tests/ui/dom-parity.test.ts` and `tests/e2e/smoke.spec.ts` in the same commit.

**The sentence after an eviction is identical in the log and in the notification** – it comes from a single formatter, `squadEvictionMessage`: `Brak miejsca na <POZ> – kontrakt rozwiązany: <nazwa> (<ovr> OVR, <wiek> <lata/lat>).` [No room at this position – contract terminated: name (OVR, age).]. The overlay describes the same pair of players before the decision, but uses the future tense and a two-row balance, so it does not share the sentence meant for an event that has happened.

The overlay gets no colour of its own: an eviction is a consequence of an ordinary transfer, not a new category of event, so it uses the existing tokens `--surface-panel`, `--border-card` and `--text-primary`.

**Visual grammar.** The overlay looks like a compact offer card, not a separate alarm screen: it has a `10px` radius, a neutral `LICZEBNOŚĆ KADRY` strip on `--surface-inset`, an interior with `13px` padding and the same Figtree hierarchy as the other cards. The strip has `12px 13px` padding, `12px/700` text with `line-height: 1.25`, `0.08em` tracking and the colour `--text-secondary`: it is a section label, but neither a cramped micro-label nor a second title. The transfer balance is a definition list with two neutral rows: the uppercase label `DOŁĄCZY` / `ODEJDZIE` on the left, the bold surname, OVR and age on the right. The information gets no direction colour, because both rows are facts that make up one decision, not separate assessments. The buttons have a `9px` radius, a minimum of `44px`, a safe neutral variant and a dark confirming variant; dark means „I confirm a negative consequence”, while the green variant remains reserved for an ordinary, favourable choice of offer. They keep hover, active and focus states and `touch-action: manipulation`. The panel stops overscroll, and the overlay's padding takes the safe area into account. The overlay sits on layer `50`, explicitly above the notification (`40`), so their order does not depend on where they are rendered in the DOM.

## Notifications and decision log (2026-10-08)

The owner's decision: consistency and no omitted data. **Every transfer decision has one sentence**, from the formatter in `src/logic/decision-messages.ts`. The reducer writes it to the log („Ostatnie decyzje transferowe” [Latest transfer decisions]), and the notification shows **the same entry word for word**, only once the reducer has accepted the decision (`pendingNotificationText`), so the banner and the log cannot describe one decision differently. This covers taking, haggling (won and lost), lack of funds and „pas” [pass] on every card type.

- **Second person, past tense**: „Kupiłeś” [You bought], „Sprzedałeś” [You sold], „Podpisałeś kontrakt z” [You signed a contract with], „Przedłużyłeś kontrakt z” [You extended the contract with], „Odrzuciłeś ofertę:” [You rejected the offer:], „Zatrzymałeś” [You kept]. A won haggle is a prefix („Utargowałeś niższą kwotę.” [You haggled a lower fee.]) before the ordinary transaction sentence, so the amount and wage are always there. The prefix also stays when after the haggling there was not enough money for the purchase: the player won the haggle and lost the transfer, and the log says both.
- **A player is always `playerFacts`**: `K. Nowy (73 OVR, 24 lata)` [24 years old], likewise in the sentence about an eviction and about an academy debut.
- **Every amount goes through `money()`**, a wage as `money()/rok` [per year]. The wage is given for every decision that changes the wage bill (purchase, free agent, sale, extension, departure after a lost haggle), and for a sale it is the wage from the contract, with the multiplier.
- **The notification adds only the budget forecast**: „Prognozowana zmiana budżetu rośnie do +1,20 mln €.” [The forecast budget change rises to +€1.20 million.], computed from the squad the reducer actually left (eviction and academy debutant included). When the decision did not move it, there is no sentence.
- **Stalling** is announced immediately (the new terms are known before the reducer) and lists every term that changed: the fee and wage for a purchase, the wage for a free agent and an extension, the fee for a sale.

Messages outside decisions (resuming a game, time running out, save errors) keep their own texts in `src/ui/app.tsx`.

## Deliberately deferred

**Dark mode.** Adding it later is a matter of swapping values in one file of variables; designing both at once now doubles the number of decisions before any of them has been tested in the game. Until then the palette is to live in CSS variables, not in values written into components.
