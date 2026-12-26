/// <reference types="vite/client" />

/** The newest row of the change history, written into the code by the build (vite.config.ts). */
declare const CHANGELOG_HEAD: {
  readonly newest: import("./logic/changelog-groups").ChangelogGroup;
  readonly olderCount: number;
};
