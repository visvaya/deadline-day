/**
 * Vitest setup file: an unexpected console.error or console.warn fails the test that printed it.
 *
 * A warning that only scrolls past in a test log is read by nobody (React act warnings, errors caught
 * and logged). A test that expects the output spies on the method itself (`vi.spyOn(console, "error")
 * .mockImplementation(...)`), which replaces the collector for that test.
 */
import { afterEach, beforeEach } from "vitest";

type Method = "error" | "warn";
const METHODS: readonly Method[] = ["error", "warn"];

const originals = { error: console.error, warn: console.warn };
let collected: string[] = [];

beforeEach(() => {
  collected = [];
  for (const method of METHODS) {
    console[method] = (...args: unknown[]): void => {
      collected.push(`console.${method}: ${args.map(String).join(" ")}`);
    };
  }
});

afterEach(() => {
  // Restore first, so a failure here does not leave the collector in place for the next test.
  for (const method of METHODS) console[method] = originals[method];
  const output = collected;
  collected = [];
  if (output.length > 0) {
    throw new Error(
      `Unexpected console output; spy on the method in the test if it is expected:\n${output.join("\n")}`
    );
  }
});
