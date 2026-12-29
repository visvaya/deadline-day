import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

/**
 * A small "?" that explains the thing next to it.
 *
 * Generic on purpose: the staff report's confidence row is the first caller,
 * but every row of a report that states a rule rather than a number will want
 * the same affordance, and a second hand-rolled copy would drift on the parts
 * that are easy to get wrong - the tap handling and the accessible wiring.
 *
 * What it owns:
 *
 * - opening for a mouse (hover), a keyboard (focus) and a finger (one tap);
 * - closing on leave, blur, Escape, a second tap, and any pointer landing
 *   outside it;
 * - `aria-describedby`, which resolves whether or not the popover is on
 *   screen, so a screen reader hears the explanation without opening anything.
 *
 * What it does NOT own: where the panel sits. That is anchored by the caller's
 * own CSS against whatever container should bound its width - see
 * `.dd-staff-confidence` in styles.css, which makes it exactly as wide as the
 * report row rather than as wide as this 14px button.
 */
/**
 * Where the panel's left edge goes, measured inside the row it is anchored to.
 *
 * Centred on the trigger, then clamped to the row - a tooltip belongs under
 * the thing it explains, but this one sits at the end of a label that often
 * runs to the right edge of the card, and centring alone is exactly what put
 * the panel outside the card before. Clamping keeps the containment guarantee
 * while leaving the panel under the mark whenever there is room for it.
 *
 * Pure, so the arithmetic is testable without a layout engine; the component
 * only feeds it measurements.
 */
export const popoverLeft = ({
  rowWidth,
  triggerCentre,
  panelWidth,
}: {
  rowWidth: number;
  triggerCentre: number;
  panelWidth: number;
}): number => {
  const centred = triggerCentre - panelWidth / 2;
  // A panel wider than its row has nowhere to go: pin it to the left rather
  // than letting the clamp invert and push it off the other edge.
  const rightmost = Math.max(0, rowWidth - panelWidth);
  return Math.min(Math.max(centred, 0), rightmost);
};

/** The gap between the trigger and its panel, in px. Mirrors the `6px` in
 * `.dd-info-popover-panel`; kept here so the fit test measures what the
 * stylesheet actually reserves. */
export const POPOVER_GAP = 6;

/**
 * Whether the panel has to open downwards instead of up.
 *
 * The panel's resting place is above the trigger, which is right for a row in
 * the middle of a screen and wrong for the HUD: it sits under the top edge of
 * the viewport, so a long explanation opened upwards and had its first lines
 * cut off. Horizontal containment was solved from the start (`popoverLeft`);
 * this is the same guarantee on the other axis, and it was missing.
 *
 * Falls back to opening upwards when neither direction fits, because the panel
 * is bottom-anchored by default and a tie should not move it for nothing.
 *
 * Pure, so the arithmetic is testable without a layout engine.
 */
export const popoverOpensBelow = ({
  triggerTop,
  triggerBottom,
  panelHeight,
  viewportHeight,
}: {
  /** Viewport-relative top edge of the trigger. */
  triggerTop: number;
  /** Viewport-relative bottom edge of the trigger. */
  triggerBottom: number;
  panelHeight: number;
  viewportHeight: number;
}): boolean => {
  const fitsAbove = triggerTop - POPOVER_GAP >= panelHeight;
  if (fitsAbove) return false;
  const fitsBelow = viewportHeight - triggerBottom - POPOVER_GAP >= panelHeight;
  return fitsBelow;
};

/**
 * Closes an open panel on Escape and on a press elsewhere. Returns the mark's
 * click handler, which opens the panel or, at the end of a second tap, closes it.
 */
const useDismissal = (
  open: boolean,
  setOpen: (open: boolean) => void,
  root: RefObject<HTMLElement | null>
) => {
  const tapCloses = useRef(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Marks the press as handled, the same way SquadDrawer and
        // SquadEvictionDialog do, so a persistent NotificationBanner's own
        // Escape listener - which sits on `window` precisely so it runs last
        // (see notification-banner.tsx) - can tell this layer already
        // consumed the press and leave the banner open for a second,
        // separate press.
        event.preventDefault();
        setOpen(false);
      }
    };
    // `document`, capture phase (the trailing `true`), not the bubble phase:
    // a popover can itself be open inside SquadDrawer, whose own Escape
    // handler also sits on `document`, in the bubble phase, and does not
    // check `defaultPrevented` (it is a focus trap; a nested overlay is not
    // its concern). Two bubble-phase listeners on the same target run in
    // registration order, which this popover cannot control - it can open
    // long after the drawer has already mounted and attached its listener.
    // Capture-phase listeners on `document` run before ANY bubble-phase
    // listener on `document`, regardless of registration order, so this is
    // the one placement that reliably lets the popover answer first. See
    // notification-banner.tsx for the next layer up (bubble phase on
    // `window`, which every `document` listener - capture or bubble - has
    // already had a turn before).
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open, setOpen]);

  // Every press on the page, not only one on the mark: a finger that lands just beside it sends
  // pointerdown to the neighbouring text, and the browser still hands the click to the button.
  useEffect(() => {
    const onPress = (event: PointerEvent) => {
      // A mouse opens the panel by hovering, so its click never closes it.
      tapCloses.current = open && event.pointerType !== "mouse";
      // Anything happening elsewhere dismisses it - including switching to
      // another player's report, which is a pointer landing outside this button.
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPress, true);
    return () => document.removeEventListener("pointerdown", onPress, true);
  }, [open, setOpen, root]);

  // `detail` is 0 for a click that no press made: the keyboard, or an assistive technology. It
  // only opens, so that what an earlier press elsewhere recorded is never read by it.
  return (event: { detail: number }) => {
    setOpen(event.detail === 0 || !tapCloses.current);
    tapCloses.current = false;
  };
};

/** The words the mark follows, the last one bound to it: a line never breaks between the two. */
const boundToLastWord = (words: string, mark: ReactNode) => {
  const cut = words.lastIndexOf(" ") + 1;
  return (
    <>
      {words.slice(0, cut)}
      <span className="dd-info-popover-tail">
        {words.slice(cut)}
        {mark}
      </span>
    </>
  );
};

/** Figtree's "?" at weight 500 and 8.5 px, its ink centred in a 13 px box. */
const QUESTION_MARK =
  "M5.87 7.84 5.85 6.33 6.34 6.31Q6.87 6.29 7.21 6Q7.54 5.71 7.54 5.21Q7.54 4.75 7.23 4.45Q6.91 4.15 6.41 4.15Q6.04 4.15 5.77 4.33Q5.5 4.5 5.4 4.76L4.65 4.53Q4.82 4.03 5.28 3.72Q5.74 3.41 6.41 3.41Q6.98 3.41 7.41 3.64Q7.85 3.87 8.1 4.28Q8.35 4.68 8.35 5.21Q8.35 5.68 8.14 6.05Q7.93 6.42 7.55 6.64Q7.17 6.87 6.67 6.91L6.66 7.84ZM6.26 9.59Q6.04 9.59 5.89 9.43Q5.73 9.28 5.73 9.06Q5.73 8.83 5.89 8.68Q6.04 8.53 6.26 8.53Q6.49 8.53 6.64 8.68Q6.79 8.83 6.79 9.06Q6.79 9.28 6.64 9.43Q6.49 9.59 6.26 9.59Z";

export const InfoPopover = ({
  text,
  label,
  action,
  align = "clamped",
  after,
}: {
  /** The explanation. Plain text - this is a description, not a panel. */
  text: string;
  /** Accessible name of the trigger, e.g. "Co oznacza ten poziom pewności". */
  label: string;
  /** `data-dd-action`, the public contract with the DOM-parity and e2e tests. */
  action: string;
  /** Narrow hosts such as a HUD column can right-align a wider panel instead
   * of constraining it to the host's own width. */
  align?: "clamped" | "right";
  /** The words the mark follows, where their line can wrap. */
  after?: string;
}) => {
  const helpId = useId();
  const [open, setOpen] = useState(false);
  const [below, setBelow] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLSpanElement>(null);

  const close = () => setOpen(false);
  const onClick = useDismissal(open, setOpen, root);

  // Placement runs before paint, and only while open - a closed panel is
  // invisible and inert, so there is nothing to place.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const box = panel.current;
      const mark = trigger.current;
      if (!box || !mark) return;
      const markRect = mark.getBoundingClientRect();

      // Horizontal containment belongs to the clamped variant only: the
      // right-aligned one is pinned by its own CSS to a host that is narrower
      // than the panel on purpose.
      if (align !== "right") {
        // The positioned ancestor is the row the caller made `relative`; it is
        // also what `max-width: 100%` resolves against, so it is the right
        // thing to clamp within.
        const row = box.offsetParent;
        if (row) {
          // Measure at the natural offset first: `left` from a previous run
          // would otherwise feed back into the width the browser reports.
          box.style.left = "0px";
          const rowRect = row.getBoundingClientRect();
          box.style.left = `${popoverLeft({
            rowWidth: rowRect.width,
            triggerCentre: markRect.left + markRect.width / 2 - rowRect.left,
            panelWidth: box.getBoundingClientRect().width,
          })}px`;
        }
      }

      // Vertical containment applies to BOTH variants, and used to apply to
      // neither: this effect returned early for `right`, which is the HUD -
      // the one host that actually sits against the top edge.
      setBelow(
        popoverOpensBelow({
          triggerTop: markRect.top,
          triggerBottom: markRect.bottom,
          panelHeight: box.getBoundingClientRect().height,
          viewportHeight: window.innerHeight,
        })
      );
    };

    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [align, open, text]);

  const popover = (
    <span className={`dd-info-popover${align === "right" ? " is-right-aligned" : ""}`} ref={root}>
      <button
        type="button"
        ref={trigger}
        className="dd-info-popover-trigger"
        // Explicitly wired rather than left to `title`: a title attribute is
        // invisible to touch and unreliable to keyboard.
        aria-describedby={helpId}
        aria-expanded={open}
        aria-label={label}
        data-dd-action={action}
        // Hover is for a mouse and nothing else. A tap is answered on click, the
        // one event that reaches the button even when the finger lands beside
        // it, and it does not rely on focus, which Safari does not give a
        // tapped button. Where focus does arrive it opens the panel first, so
        // the click sets the state from how the press began instead of toggling.
        onClick={onClick}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") close();
        }}
        onFocus={() => setOpen(true)}
        onBlur={close}
      >
        <svg viewBox="0 0 13 13" aria-hidden="true" focusable="false">
          <circle cx="6.5" cy="6.5" r="6" />
          <path d={QUESTION_MARK} transform="translate(0 -0.5)" />
        </svg>
      </button>
      {/* Never removed from the DOM and never hidden from the accessibility
          tree - it fades with opacity alone, so aria-describedby keeps
          resolving and the panel has something to animate between. */}
      <span
        className={`dd-info-popover-panel${below ? " is-below" : ""}`}
        id={helpId}
        ref={panel}
        role="note"
        data-open={open}
      >
        {text}
      </span>
    </span>
  );
  return after === undefined ? popover : boundToLastWord(after, popover);
};
