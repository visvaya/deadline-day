# Analyst metric catalogue: source audit and decision

**Audit:** 2026-09-02
**Decision and implementation:** 2026-09-03

## Decision

The analyst report uses the names of source metrics or of explicitly described derivatives. An English name is not enough: the number displayed must keep the definition, unit, numerator, denominator, normalisation and natural bounds of the quantity it promises.

The game does not reproduce licensed match observations. Every value is a synthetic, linear presentation of the same quality percentile. The `displayScale` range therefore does not pose as a provider's empirical 5th–95th percentile, but it must be dimensionally possible and carry an explicit evidence status.

The audit does not change the balance: it does not touch `marketEdge`, percentiles, bundles, the effect on attack or defence, or the RNG order. Two identifiers were corrected, but they keep their former `metricDelta` inputs, so existing players do not get new standings from the renaming alone.

## The full catalogue in force

The direction `↑` means "more = better" and `↓` means "less = better"; in the second case the UI shows the inverted quality percentile. "Synthetic" next to a range does not mean the metric may mean anything, only that there is no claim that the ends are real league percentiles.

| ID / name in the UI | What it means | Provider and source field | Range in the game | Value type | Direction | Range evidence |
| --- | --- | --- | ---: | --- | :---: | --- |
| `goalsPreventedPer90` / **Goals Prevented /90** | Non-penalty PSxG of shots on target faced by the goalkeeper minus non-penalty goals conceded, per 90 minutes. | StatsBomb `player_season_gsaa_90` | `−0,35…+0,35` | signed goals `/90` | ↑ | **plausible**: public StatsBomb examples `+0,30` and `+0,32 /90`; the ends remain synthetic |
| `positioningErrorAverage` / **Positioning Error Average** | Average distance of the goalkeeper from the modelled optimal position on qualifying non-penalty shots. | StatsBomb `player_season_np_optimal_gk_dlength` / `gk_positioning_error` | `1,14…2,97 m` | distance, metres | ↓ | **plausible**: player-facing conversion of the synthetic `1,25…3,25 yd` through `1 yd = 0,9144 m`; the public example `1,53 yd` pins the order of magnitude of the source |
| `passCompletionAboveExpected` / **Pass Completion Above Expected** | `100 × (Σ completed − Σ xPass) / N`, where `N` is the passes with an available xPass; equivalently actual completion minus expected completion. | StatsBomb xPass + explicit local derivative | `−8…+8 pp` | signed percentage points | ↑ | unverified synthetic range |
| `longBallCompletionPct` / **Long Ball Completion %** | Share of accurate long passes among attempts. | StatsBomb `player_season_long_ball_ratio` | `25…75%` | percent | ↑ | unverified synthetic range |
| `crossClaimSuccessPct` / **Cross Claim Success %** | Share of successful claims among the goalkeeper's attempts to come out for a cross. | StatsBomb `player_match_claim_success` | `78…97%` | percent of attempts | ↑ | unverified synthetic range; the denominator is attempts, not all crosses |
| `successfulGkExitsPct` / **Successful GK Exits %** | Share of successful goalkeeper exits among all exits. | Wyscout `percent.gkSuccessfulExits` | `45…95%` | percent of attempts | ↑ | unverified synthetic range |
| `stopReducePossessionDangerPct` / **Stop or Reduce Possession Danger %** | Share of on-ball engagements that stopped or reduced the danger of the opponent's possession. | SkillCorner `Stop or Reduce Possession Danger %` | `15…65%` | percent of engagements | ↑ | unverified synthetic range |
| `defensiveDuelsWonPct` / **Defensive Duels Won %** | Share of defensive duels won. | Wyscout `percent.defensiveDuelsWon` | `45…80%` | percent | ↑ | unverified synthetic range |
| `lineBreakingPassCompletionPct` / **Line-Breaking Pass Completion %** | Share of accurate line-breaking passes in open play. | StatsBomb `player_match_lbp_completed / player_match_lbp`, explicit derivative | `45…92%` | percent | ↑ | unverified synthetic range |
| `hops` / **HOPS Rating (Normalized)** | Contextual rating of aerial ability. | StatsBomb HOPS | `0…1` | normalised rating | ↑ | **confirmed** by the provider's definition of the scale |
| `aerialWinPct` / **Aerial Win %** | Share of aerial duels won. | StatsBomb `player_season_aerial_ratio` | `35…80%` | percent | ↑ | unverified synthetic range |
| `successfulDribblesPct` / **Successful Dribbles %** | Share of successful dribbles. | StatsBomb `player_season_dribble_ratio` | `35…74%` | percent | ↑ | unverified synthetic range |
| `xaPerKeyPass` / **xA per Key Pass** | Average xA value of one key pass, set pieces included. | Wyscout `total.xgAssist / total.keyPasses`, explicit derivative | `0,04…0,23` | xG per key pass | ↑ | unverified synthetic range |
| `ballRetentionRatioUnderHighPressure` / **Ball Retention Ratio Under High Pressure** | Share of possessions retained under high pressure. | SkillCorner | `60…95%` | percent | ↑ | **plausible** from public percentage examples |
| `progressiveActionUnderIntensePressure` / **Progressive Action Under Intense Pressure** | Share of receptions under high or very high pressure after which a pass or a carry moves the ball at least 8 m forward. | SkillCorner, explicit share derivative | `20…70%` | percent of qualifying receptions | ↑ | unverified synthetic range |
| `dangerousOpponentHalfRecoveriesPer90` / **Dangerous Opponent-Half Recoveries** | Recoveries in the opponent's half leading to a shot within 20 seconds, per 90 minutes. | Wyscout `average.dangerousOpponentHalfRecoveries` | `0…1 /90` | events `/90` | ↑ | unverified synthetic range; the technical name no longer poses as a percentage |
| `dribbleCarryObv` / **Dribble & Carry OBV** | Sum of On-Ball Value added by dribbles and carries, per 90 minutes. | StatsBomb `player_season_obv_dribble_carry_90` | `−0,05…+0,25 /90` | signed OBV `/90` | ↑ | unverified synthetic range |
| `xgotMinusXg` / **Shooting Goals Added** | Sum of post-shot xGOT minus sum of pre-shot xG for the player's shots, per 90 minutes. | Opta `Shooting Goals Added = xGOT − xG` | `−0,10…+0,20 /90` | signed goals `/90` | ↑ | unverified synthetic range; the `/90` aggregation is explicit in the value |
| `xgPerShot` / **NP xG/Shot** | Average xG of a non-penalty shot. | StatsBomb `player_season_np_xg_per_shot` | `0,06…0,24` | xG per non-penalty shot | ↑ | unverified synthetic range |
| `successfulLinkupPlaysPct` / **Successful Link-Up Plays %** | Share of successful link-up plays. | Wyscout `percent.successfulLinkupPlays` | `35…80%` | percent | ↑ | unverified synthetic range |
| `passCompletionRatioUnderHighPressure` / **Pass Completion Ratio Under High Pressure** | Share of accurate passes made under high pressure. | SkillCorner | `65…95%` | percent | ↑ | **plausible** from public percentage examples |

The executable source of truth for fields, numerators, denominators, units, normalisation and statuses is `src/data/analyst-metric-sources.ts`. The test `tests/logic/analyst-metrics.test.ts` requires exactly one manifest entry for every active metric and pins all `displayScale` ends.

Each of the 21 metrics also has a short `helpText` in Polish in `ANALYST_METRICS`. The UI shows it through the shared `InfoPopover` next to the canonical name: the explanation says what the value measures and which direction it has, but adds no new signal and does not reveal the hidden ceiling.

## Audit of pairs and impact sides

A pair describes one readable aspect of a player's game in a given position. `impactSide` says which side of team quality the hidden `marketEdge` goes to; it is not a separate rating of each metric. The catalogue of pairs in force stays unchanged:

| Group | Set | Pair | Impact | Rationale |
| --- | --- | --- | :---: | --- |
| BR (goalkeeper) | shot stopping | Goals Prevented /90 + Positioning Error Average | defence | shot-stopping result and positioning quality |
| BR | build-up | Pass Completion Above Expected + Long Ball Completion % | attack | pass quality above the difficulty of the attempts and success of long build-up |
| BR | penalty-area command | Cross Claim Success % + Successful GK Exits % | defence | success at claiming crosses and at the other exits |
| ŚO (centre-back) | defending | Stop or Reduce Possession Danger % + Defensive Duels Won % | defence | defusing danger and the outcome of the duel |
| ŚO | progression | Line-Breaking Pass Completion % + Pass Completion Above Expected | attack | breaking lines and pass quality adjusted for difficulty |
| ŚO | aerial | HOPS Rating (Normalized) + Aerial Win % | defence | contextual quality and raw success in the air |
| full-back | defending | Stop or Reduce Possession Danger % + Defensive Duels Won % | defence | the same defensive aspect as for the centre-back |
| full-back | carrying | Dribble & Carry OBV + Successful Dribbles % | attack | value of progression with the ball and success of attempts |
| full-back | creation | xA per Key Pass + Line-Breaking Pass Completion % | attack | quality of the final pass and progression by passing |
| central midfielder | passing | Line-Breaking Pass Completion % + Pass Completion Above Expected | attack | progression and pass quality above the modelled expectation |
| central midfielder | press resistance | Ball Retention Ratio Under High Pressure + Progressive Action Under Intense Pressure | attack | retention and progression after receiving under pressure |
| central midfielder | active defending | Dangerous Opponent-Half Recoveries + Stop or Reduce Possession Danger % | defence | recovery leading to a shot within 20 s and defusing danger; the set describes pressing, although the first metric has the offensive outcome of the event |
| attacking midfielder | creation | xA per Key Pass + Line-Breaking Pass Completion % | attack | quality of the shots created and line-breaking passes |
| attacking midfielder | carrying | Dribble & Carry OBV + Successful Dribbles % | attack | value and success of one-on-one play with the ball |
| attacking midfielder | finishing | Shooting Goals Added + NP xG/Shot | attack | quality of shot execution and quality of the chosen non-penalty attempts |
| striker | finishing | Shooting Goals Added + NP xG/Shot | attack | the same shooting aspect as for the attacking midfielder |
| striker | link-up play | Successful Link-Up Plays % + Pass Completion Ratio Under High Pressure | attack | success of link-up plays and of passes under pressure |
| striker | aerial | HOPS Rating (Normalized) + Aerial Win % | attack | contextual quality and aerial duel success in an attacking role |

The only set that needs a further word is the central midfielder's active defending. Wyscout defines `dangerousOpponentHalfRecoveries` as recoveries in the opponent's half leading to a shot within 20 seconds and offers an `average` variant per 90 minutes. It is neither a general recovery percentage nor pure offensive output; in this pair it measures the effect of pressing. It therefore stays on the defence side, next to the direct measure of defusing danger.

## Main rulings

### Goals Prevented instead of Shot Stopping %

Opta's `Goals Prevented Rate` is the ratio `xGOT faced / goals conceded` with a base of `1,0`, so it does not fit a signed percentage around zero. The more interesting StatsBomb quantity was chosen: `gsaa_90`, goals prevented above expectation per 90 minutes. The UI shows it as `Goals Prevented /90`; the range `−0,35…+0,35 /90` covers the public StatsBomb examples `+0,30` and `+0,32 /90`.

### Positioning Error Average remains a real distance

This is not a local index. StatsBomb describes the quantity as the average distance from the modelled optimal position, and newer material uses the exact term `Positioning Error Average`. Yards as the source unit are a deliberate inference from the documented `120 × 80` pitch coordinate system; the public example `1,53` sets the order of magnitude, but not the empirical distribution. The UI uses metres, which are more convenient for a Polish player: the synthetic range `1,25…3,25 yd`, converted exactly through `1 yd = 0,9144 m`, gives the presentation range `1,14…2,97 m`. The status stays plausible, not confirmed.

### Pass Completion Above Expected is a workable derivative of xPass

xPass gives every qualifying attempt a probability of completion. For the set of passes for which the model returns xPass, the sum of probabilities can be treated as the expected number of completed passes. The game therefore pins the derivative `100 × (Σ completed − Σ xPass) / N`, where `completed` is `1` or `0` and `N` is the number of passes with an available xPass. This is exactly the difference between actual and expected completion percentage, expressed in percentage points. The name does not pose as a native StatsBomb field, and the range `−8…+8 pp` still has the status of an unverified synthetic range.

### Shooting Goals Added is not Goals Added

Opta calls the difference `xGOT − xG` exactly `Shooting Goals Added (SGA)`. [Goals Added (g+) by American Soccer Analysis](https://www.americansocceranalysis.com/what-are-goals-added) is a different model: it assigns value to many actions with the ball, not only to the quality of shot execution. Changing the label to plain `Goals Added` would therefore be less precise.

### CCAA remains excluded

StatsBomb's `CCAA` describes a goalkeeper's tendency to attempt to claim crosses relative to expectation, not success or quality. A game without tactics or style matching gives the player no decision in which merely "comes out more often" would be unambiguously better. The information about claim quality is carried by `Cross Claim Success %`.

## Range evidence statuses

1. **confirmed**: the ends follow from a documented scale or distribution;
2. **plausible**: public examples confirm the unit and order of magnitude, but not the whole distribution;
3. **definition-bounded**: there is no distribution, but the definition and natural bounds rule out impossible values;
4. **unverified**: the ends are synthetic and do not yet have a public anchor. This does not invalidate a correct definition, but the range must not be called empirically verified.

## Pinned sources

| ID | Source | What it proves |
| --- | --- | --- |
| SB-IQ | MCP `football-docs` → `statsbomb/iq-metrics-glossary`, accessed 2026-09-02 | StatsBomb definitions: GSAA, positioning error, OBV, claim success, LBP and CCAA |
| SB-PS | MCP `football-docs` → `statsbomb/player-season-stats`, accessed 2026-09-02 | season fields, including `gsaa_90`, `np_optimal_gk_dlength`, `np_xg_per_shot` and `obv_dribble_carry_90` |
| SB-COORD | MCP `football-docs` → `statsbomb/coordinate-system`, accessed 2026-09-03 | the StatsBomb pitch has `120 × 80` coordinates in yards; the basis of the inference about the distance unit |
| SB-GK-2019 | [StatsBomb: The Two Gianluigis](https://statsbomb.com/articles/soccer/the-two-gianluigis-will-donnarumma-dominate-in-goal-for-the-next-20-years-like-buffon-did-for-the-last-20/), accessed 2026-09-03 | public examples `+0,30`, `+0,32 GSAA/90` and positioning error `1,53` |
| SB-GK-2025 | [Hudl StatsBomb: Europe Women's Goalkeepers 2024-25](https://www.hudl.com/blog/europe-women-goalkeepers-2024-25-statsbomb), accessed 2026-09-03 | the exact name `Positioning Error Average` |
| SB-RADAR | [Hudl StatsBomb: New Radars 2023](https://www.hudl.com/blog/new-statsbomb-radars-2023-update), accessed 2026-09-02 | public StatsBomb radar names and definitions |
| SB-HOPS | [Hudl StatsBomb: HOPS metrics](https://www.hudl.com/blog/statsbomb-hops-set-pieces-upgrades), accessed 2026-09-02 | `HOPS Rating (Normalized)` has a `0–1` scale |
| SB-XPASS | [Hudl StatsBomb: Expected Pass](https://www.hudl.com/blog/statsbomb-models-expected-pass-xpass-and-pass-clustering), accessed 2026-09-02 | completion probability of a single pass and the soundness of comparing the sum of outcomes with the sum of expectations |
| SB-LBP | [Hudl StatsBomb: Line-Breaking Passes](https://www.hudl.com/blog/hudl-statsbomb-launch-new-360-metrics-line-breaking-passes-and-ball-receipts-in-space), accessed 2026-09-02 | definition of line-breaking passes |
| OPTA-XGOT | [Opta Analyst: What Are Expected Goals on Target?](https://theanalyst.com/articles/what-are-expected-goals-on-target-xgot), accessed 2026-09-02 | `Shooting Goals Added = xGOT − xG` and the separate definition of `Goals Prevented Rate` |
| WY-API | [Wyscout: Players WyID AdvancedStats](https://support.wyscout.com/players-wyid-advancedstats), accessed 2026-09-02 | the split into `total`, `average` and `percent`, including recoveries `/90` |
| WY-GLOSSARY | [Wyscout Data Glossary](https://dataglossary.wyscout.com/player_metrics/), accessed 2026-09-02 | definitions of duels, dribbles, long passes and goalkeeper exits |
| SC-PRESSURE | [SkillCorner: Scouting South America](https://skillcorner.com/articles/scouting-south-america), accessed 2026-09-02 | under-pressure indicators are presented as percentages |
| SC-PROGRESSIVE | [SkillCorner: Progressive Actions Under Intense Pressure](https://www.skillcorner.com/es/articles/metric-explainer-progressive-actions-under-intense-pressure), accessed 2026-09-02 | the 8 m progression threshold and the scope of under-pressure events |
| SC-DEFENCE | [SkillCorner: Profiling Centre-Backs](https://skillcorner.com/us/articles/smarter-scouting---profiling-players-beyond-the-position-group-centre-backs), accessed 2026-09-02 | numerator and denominator of `Stop or Reduce Possession Danger %` |

The StatsBomb material from the MCP server is the `football-docs` catalogue write-up, not a public export of the commercial IQ. It serves to pin fields and definitions; public Hudl StatsBomb pages are additional evidence of names and order of magnitude. The report does not claim to have obtained a licensed league distribution.

## Technical contracts

- `tests/logic/analyst-metrics.test.ts` pins the complete catalogue, units, natural bounds and all scale ends.
- `tests/logic/analyst-report.test.ts` pins percentiles for the renamed metrics. The seed compatibility map in `src/logic/analyst-report.ts` prevents them from being redrawn.
- `tests/ui/game-save.test.ts` pins the schema migration 7/8/9 → 10. Old IDs are accepted only for versions 7/8; version 9 converts the presentation value in yards to metres from the preserved percentile, and the current save requires the new IDs.
- `tests/ui/common-components.test.ts` and its snapshot pin the rendered names, numbers, units, full `aria-label` and the presence of the Polish explanation for every metric.
- `tests/e2e/smoke.spec.ts` checks at 360 px width that both `?` marks are available, that the popover opens on hover and that it causes no horizontal overflow.
- The change does not require `golden:retrace`: engine state, decisions, RNG and replays are unchanged.
