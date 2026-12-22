/**
 * @vitest-environment jsdom
 */
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

import { StickyActionBar } from "../../src/ui/components/sticky-action-bar";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("reserves the bar's height at mount, before the resize observer reports", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {}
      disconnect(): void {}
    }
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    height: 111,
  } as DOMRect);
  document.documentElement.style.setProperty("--dd-action-bar-height", "80px");

  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(createElement(StickyActionBar, { label: "Akcje" }, null)));

  expect(document.documentElement.style.getPropertyValue("--dd-action-bar-height")).toBe("111px");
  act(() => root.unmount());
});
