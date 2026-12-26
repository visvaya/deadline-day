/**
 * Reads a Cloudflare static-assets `_headers` file. `pnpm preview` serves its `/*` rule (vite.config.ts), so
 * the browser tests run under the production content security policy, and the check of a deployed release
 * compares what the host sends with every rule (served-release.mjs). That check runs on plain Node, which
 * only strips the types: keep this file free of imports.
 */
export type HeaderRule = { path: string; headers: Record<string, string> };

export const headerRules = (text: string): HeaderRule[] => {
  const rules: HeaderRule[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      rules.push({ path: line.trim(), headers: {} });
      continue;
    }
    const rule = rules.at(-1);
    const colon = line.indexOf(":");
    if (colon < 0) throw new Error(`_headers: no colon in header line "${line.trim()}"`);
    if (rule) rule.headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return rules;
};

/** The headers of the `/*` rule, which the host sends with every response. */
export const allPathHeaders = (text: string): Record<string, string> =>
  Object.assign(
    {},
    ...headerRules(text)
      .filter((rule) => rule.path === "/*")
      .map((rule) => rule.headers)
  );

/** An exact path, or a start of one before a trailing `*`; the host's other patterns are refused. */
const matches = (pattern: string, path: string): boolean => {
  if (!/^\/[^*:]*\*?$/.test(pattern)) throw new Error(`_headers: unsupported pattern "${pattern}"`);
  return pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern;
};

/** What the host sends for a path: every matching rule adds up, and a header set twice is joined. */
export const headersForPath = (
  rules: readonly HeaderRule[],
  path: string
): Record<string, string> => {
  const headers: Record<string, string> = {};
  for (const rule of rules.filter((candidate) => matches(candidate.path, path))) {
    for (const [name, value] of Object.entries(rule.headers)) {
      headers[name] = name in headers ? `${headers[name]}, ${value}` : value;
    }
  }
  return headers;
};
