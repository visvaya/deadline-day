export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Dependabot writes its own titles and cannot keep a grouped update short, so
    // CI sets PR_AUTHOR and the length rule is off for its pull requests only.
    "header-max-length": [process.env.PR_AUTHOR === "dependabot[bot]" ? 0 : 2, "always", 72],
    // subject-case is left off (also off by default in config-conventional):
    // it classifies the whole subject as one case, so any mention of a
    // file name or a proper noun blocks it. Lowercase-first-word stays a
    // written convention, not a hook.
  },
};
