import { useState } from "react";

import changelogUrl from "../../data/changelog.json?url&no-inline";
import { DEVELOPMENT_NOTICE, TECHNICAL_CHANGES_NOTE } from "../../data/changelog";
import {
  groupChangelog,
  groupDateLabel,
  groupVersionLabel,
  parseChangelog,
  type ChangelogGroup,
} from "../../logic/changelog-groups";
import { SectionHeading } from "./section-heading";

const { newest, olderCount } = CHANGELOG_HEAD;

/** A request with no answer by then has failed, so a stalled connection gets the retry too. */
const HISTORY_FETCH_TIMEOUT_MS = 10_000;

/** The whole changelog as the player reads it: runs of technical-only versions as one row. */
const fetchGroups = async (): Promise<readonly ChangelogGroup[]> => {
  const response = await fetch(changelogUrl, {
    signal: AbortSignal.timeout(HISTORY_FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`the change history: HTTP ${response.status}`);
  return groupChangelog(parseChangelog(await response.json()), TECHNICAL_CHANGES_NOTE);
};

/**
 * "Historia zmian" on the start screen: collapsed to the newest row until the
 * player expands it; the state is not kept (docs/decisions/design-system.md).
 * The older rows are fetched then; a failed fetch stays inside this section,
 * and the same button tries again, so the focus does not move.
 */
export const ChangelogSection = () => {
  const [expanded, setExpanded] = useState(false);
  const [history, setHistory] = useState<"idle" | "loading" | "failed" | readonly ChangelogGroup[]>(
    "idle"
  );
  const failed = expanded && history === "failed";

  const load = async () => {
    setHistory("loading");
    setHistory(await fetchGroups().catch(() => "failed" as const));
  };
  const toggle = () => {
    if (expanded && !failed) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    if (history === "idle" || history === "failed") void load();
  };

  let status = "";
  if (expanded && history === "loading") status = "Wczytuję starsze wersje…";
  // A window of an older release asks for a file that is gone: only a reload helps it.
  if (failed) {
    status = "Nie udało się wczytać starszych wersji. Jeśli to się powtarza, odśwież stronę.";
  }

  return (
    <section aria-labelledby="changelog-heading">
      <SectionHeading id="changelog-heading" title="Historia zmian" />
      <p className="dd-note">{DEVELOPMENT_NOTICE}</p>
      <ul className="dd-changelog">
        {(expanded && typeof history === "object" ? history : [newest]).map((group) => (
          <li key={group.newest}>
            <div className="dd-changelog-heading">
              <strong>{groupVersionLabel(group)}</strong>
              <span>{groupDateLabel(group)}</span>
            </div>
            <ul>
              {group.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {/* Always in the page, so a screen reader hears the text that appears in it. */}
      <p className="dd-note" aria-live="polite">
        {status}
      </p>
      {olderCount > 0 && (
        <button
          type="button"
          className="dd-changelog-toggle"
          data-dd-action="historia-zmian"
          aria-expanded={expanded && !failed}
          onClick={toggle}
        >
          {failed ? (
            "Spróbuj ponownie"
          ) : (
            <>
              {expanded ? "Zwiń starsze wersje" : `Pokaż starsze wersje (${olderCount})`}{" "}
              <span aria-hidden="true">{expanded ? "▴" : "▾"}</span>
            </>
          )}
        </button>
      )}
    </section>
  );
};
