/**
 * A fresh random seed for a new run. This is the one place the app uses real randomness:
 * the engine itself is deterministic, and replays its seed forever.
 */
export function newSeed(): string {
  const words = new Uint32Array(2);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(words);
  } else {
    words[0] = Math.floor(Math.random() * 2 ** 32);
    words[1] = Math.floor(Math.random() * 2 ** 32);
  }
  return Array.from(words, (w) => w.toString(16).padStart(8, "0")).join("");
}
