/**
 * Reads a Cloudflare static-assets `_headers` file. `pnpm preview` serves its `/*` rule (vite.config.ts), so
 * the browser tests run under the production content security policy, and the check of a deployed release
 * compares what the host sends with every rule (served-release.mjs). That check runs on plain Node, which
 * only strips the types: keep this file free of imports.
 */
export type HeaderRule = { path: string; headers: Record<string, string> };

/** Header names compare without case. One set twice is refused: the host would join the two values. */
const setHeader = (headers: Record<string, string>, name: string, value: string): void => {
  if (Object.keys(headers).some((other) => other.toLowerCase() === name.toLowerCase())) {
    throw new Error(`_headers: header "${name}" set twice for one path`);
  }
  headers[name] = value;
};

const addUp = (rules: readonly HeaderRule[]): Record<string, string> => {
  const headers: Record<string, string> = {};
  for (const rule of rules) {
    for (const [name, value] of Object.entries(rule.headers)) setHeader(headers, name, value);
  }
  return headers;
};

/** A rule's path is an exact one, or a start of one before a trailing `*`; other patterns are refused. */
export const headerRules = (text: string): HeaderRule[] => {
  const rules: HeaderRule[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      const path = line.trim();
      if (!/^\/[^*:]*\*?$/.test(path)) throw new Error(`_headers: unsupported pattern "${path}"`);
      rules.push({ path, headers: {} });
      continue;
    }
    const rule = rules.at(-1);
    const colon = line.indexOf(":");
    if (colon < 0) throw new Error(`_headers: no colon in header line "${line.trim()}"`);
    if (rule) {
      setHeader(rule.headers, line.slice(0, colon).trim(), line.slice(colon + 1).trim());
    }
  }
  return rules;
};

/** The headers of the `/*` rule, which the host sends with every response. */
export const allPathHeaders = (text: string): Record<string, string> =>
  addUp(headerRules(text).filter((rule) => rule.path === "/*"));

const matches = (pattern: string, path: string): boolean =>
  pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern;

/** What the host sends for a path: every matching rule adds up. */
export const headersForPath = (
  rules: readonly HeaderRule[],
  path: string
): Record<string, string> => addUp(rules.filter((rule) => matches(rule.path, path)));
