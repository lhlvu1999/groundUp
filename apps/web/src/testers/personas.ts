import type { TesterRng } from "./rng";

/**
 * Synthetic first-time players. None of them knows anything about running a business or about
 * the game: they do not read the trade-offs, so they choose by habit, by luck, or not at all.
 * That is the point: they find what a person who does not know what is going on would find.
 *
 * Each persona is a bundle of habits. The driver (driver.ts) does the clicking.
 */
export interface Persona {
  id: string;
  /** One line, for the report. */
  habit: string;
  /** Which option on a decision: an index, or "later" to put it off. */
  choose(rng: TesterRng, optionCount: number): number | "later";
  /** Chance of filling in the Predict step instead of skipping it. */
  predict: number;
  /** Chance, after choosing, of taking the choice back and choosing again. */
  changeMind: number;
  /** Chance per screen of wandering off to another page before coming back. */
  wander: number;
  /** Chance per screen of closing the tab and opening the app again. */
  reload: number;
  /** Finish the week without ever opening an event. */
  ignoreEvents: boolean;
  /** Opens every "Explain" and "Show all" it can see. */
  curious: boolean;
  /** How many times it goes back to an earlier week from the end screen before stopping. */
  rewinds: number;
  /** How it fills the setup screens. */
  setup: "first" | "random";
  name: "suggestion" | "empty_first" | "odd" | "long" | "blank_spaces";
}

const base: Omit<Persona, "id" | "habit"> = {
  choose: (rng, n) => rng.int(n),
  predict: 0,
  changeMind: 0,
  wander: 0,
  reload: 0,
  ignoreEvents: false,
  curious: false,
  rewinds: 0,
  setup: "random",
  name: "suggestion",
};

export const PERSONAS: Persona[] = [
  {
    ...base,
    id: "clicker",
    habit: "Picks a random option every time, never predicts",
  },
  {
    ...base,
    id: "first_choice",
    habit: "Always the first option listed; predicts half the time",
    choose: () => 0,
    predict: 0.5,
    setup: "first",
  },
  {
    ...base,
    id: "last_choice",
    habit: "Always the last option listed; predicts every time",
    choose: (_rng, n) => n - 1,
    predict: 1,
  },
  {
    ...base,
    id: "procrastinator",
    habit: "Puts every decision off, so each one runs out and goes ahead on its default",
    choose: () => "later",
  },
  {
    ...base,
    id: "ignorer",
    habit: "Never opens an event: just keeps finishing the week",
    ignoreEvents: true,
    setup: "first",
  },
  {
    ...base,
    id: "second_guesser",
    habit: "Chooses, takes it back, chooses something else, wanders away and comes back",
    changeMind: 0.7,
    wander: 0.3,
    predict: 0.6,
  },
  {
    ...base,
    id: "explorer",
    habit: "Taps every Explain and Show all, predicts every time, reads everything",
    curious: true,
    predict: 1,
    wander: 0.2,
  },
  {
    ...base,
    id: "reloader",
    habit: "Closes the tab and comes back, over and over, mid-week and mid-decision",
    reload: 0.35,
    predict: 0.4,
  },
  {
    ...base,
    id: "odd_name",
    habit: "Types markup as the business name and picks at random",
    name: "odd",
    predict: 0.5,
  },
  {
    ...base,
    id: "rushed",
    habit:
      "Presses Confirm with no name first, then types only spaces, then gives up and takes a suggestion",
    name: "blank_spaces",
    choose: (rng, n) => (rng.chance(0.5) ? 0 : rng.int(n)),
  },
  {
    ...base,
    id: "rewinder",
    habit: "Reaches the end, goes back to a random earlier week, plays on, and does it once more",
    rewinds: 2,
    predict: 0.5,
  },
  {
    ...base,
    id: "long_name",
    habit: "Types a very long business name",
    name: "long",
  },
];
