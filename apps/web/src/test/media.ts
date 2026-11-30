/**
 * A controllable window.matchMedia for tests. jsdom has none, and reduced motion is one of
 * the things we test. Only "prefers-reduced-motion: reduce" is ever true.
 */
type Listener = (event: MediaQueryListEvent) => void;

const state = { reduce: false, listeners: new Set<Listener>() };

export function installMatchMedia(): void {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList =>
      ({
        media: query,
        get matches() {
          return query.includes("prefers-reduced-motion") ? state.reduce : false;
        },
        onchange: null,
        addEventListener: (_type: string, listener: Listener) => state.listeners.add(listener),
        removeEventListener: (_type: string, listener: Listener) =>
          state.listeners.delete(listener),
        addListener: (listener: Listener) => state.listeners.add(listener),
        removeListener: (listener: Listener) => state.listeners.delete(listener),
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList,
  });
}

/** Simulates the user switching the OS "reduce motion" setting. */
export function setSystemReducedMotion(value: boolean): void {
  state.reduce = value;
  for (const listener of [...state.listeners]) {
    listener({ matches: value } as MediaQueryListEvent);
  }
}

export function resetMedia(): void {
  state.reduce = false;
  state.listeners.clear();
}
