import type { RegistrationLike } from "../../src/ui/game-update";

/** A service worker whose state the test moves on, as the browser would. */
export const makeWorker = (state = "installing") => {
  const listeners = new Set<() => void>();
  const worker = {
    state,
    messages: [] as unknown[],
    postMessage: (message: unknown) => worker.messages.push(message),
    addEventListener: (_type: "statechange", listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: "statechange", listener: () => void) => listeners.delete(listener),
    moveTo: (next: string) => {
      worker.state = next;
      for (const listener of [...listeners]) listener();
    },
    listeners,
  };
  return worker;
};

export type FakeWorker = ReturnType<typeof makeWorker>;

export const makeRegistration = (
  workers: { active?: FakeWorker; installing?: FakeWorker; waiting?: FakeWorker } = {},
  update: () => Promise<unknown> = () => Promise.resolve()
) => {
  const found = new Set<() => void>();
  const registration = {
    active: workers.active ?? null,
    installing: workers.installing ?? null,
    waiting: workers.waiting ?? null,
    update,
    addEventListener: (_type: "updatefound", listener: () => void) => found.add(listener),
    removeEventListener: (_type: "updatefound", listener: () => void) => found.delete(listener),
    /** The browser found a newer worker and starts storing it. */
    find: (worker: FakeWorker) => {
      registration.installing = worker;
      for (const listener of [...found]) listener();
    },
    found,
  } satisfies RegistrationLike & Record<string, unknown>;
  return registration;
};
