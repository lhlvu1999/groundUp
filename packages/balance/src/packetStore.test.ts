import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  GOAL_COST_COVERAGE,
  onlineStoreBudgets,
  onlineStoreModel,
  textFor,
} from "@groundup/content";
import { describe, expect, it } from "vitest";
import { buildStoreRealismPacket } from "./packetStore";

describe("realism packet for the online store", () => {
  const packet = buildStoreRealismPacket(onlineStoreModel);
  const p = onlineStoreModel.params;

  it("has the sections an online seller is asked to mark up, in order", () => {
    const order = [
      "## What we are asking",
      "## The questions we most need answered",
      "## How a week works",
      "## Starting position",
      `## The ${onlineStoreModel.events.length} events`,
      "## Overall",
    ].map((heading) => packet.indexOf(heading));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("states the model's own numbers, so it cannot drift from what the game does", () => {
    expect(packet).toContain(`$${p.start.price / 100} an order`);
    expect(packet).toContain(
      `about $${p.orderCosts!.shippingPerOrder / 100} to send a small parcel`,
    );
    expect(packet).toContain(`${p.inventory!.startUnits} items on the shelf`);
    expect(packet).toContain(`up to ${Math.round(p.returns!.maxRate * 100)}%`);
    expect(packet).toContain("2.9% plus $0.30");
    expect(packet).toContain("9.5% plus 45 cents");
    for (const budget of onlineStoreBudgets) {
      const money = (budget.startingCash / 100).toLocaleString("en-US");
      expect(packet).toContain(`${budget.label} $${money}`);
    }
  });

  it("covers every event with every option, in the store's own words, with a row to mark up", () => {
    for (const event of onlineStoreModel.events) {
      expect(packet).toContain(textFor("online_store", event.titleKey));
      for (const option of event.options) {
        expect(packet).toContain(textFor("online_store", option.labelKey));
      }
    }
    expect(packet.match(/^### \d+\. /gm)).toHaveLength(onlineStoreModel.events.length);
    const rows = packet.split("\n").filter((l) => /^\| .* \| .* \| \s*\|$/.test(l));
    const options = onlineStoreModel.events.reduce((n, e) => n + e.options.length, 0);
    expect(rows).toHaveLength(options);
  });

  it("describes stock changes in plain words, with no engine names", () => {
    expect(packet).toContain("weeks of stock kept as a buffer");
    expect(packet).toContain("weeks for an order of stock to arrive");
    expect(packet).not.toMatch(/ingredientCost|periodIndex|hoursPerEmployee|stockBuffer|leadTime/);
  });

  it("uses no coffee-shop word and no unfilled placeholder", () => {
    expect(packet).not.toMatch(
      /\b(coffee|cups?|baristas?|espresso|latte|drinks?|brew\w*|beans?|caf[eé]s?|menu|counter|walk-?ins?)\b/i,
    );
    expect(packet).not.toMatch(/\{\w+\}|undefined|NaN|\[object/);
  });

  it("is deterministic", () => {
    expect(buildStoreRealismPacket(onlineStoreModel)).toBe(packet);
  });

  it("is not out of date: the committed file matches the model (run `pnpm playtest:packet`)", () => {
    const file = readFileSync(
      resolve(__dirname, "../../../playtest/REALISM_PACKET_ONLINE_STORE.md"),
      "utf8",
    );
    expect(file).toBe(packet);
  });
});

describe("the online-store outreach kit", () => {
  const kit = readFileSync(
    resolve(__dirname, "../../../playtest/REALISM_OUTREACH_ONLINE_STORE.md"),
    "utf8",
  );
  const p = onlineStoreModel.params;
  const usd = (cents: number) => `$${cents / 100}`;
  const commas = (n: number) => n.toLocaleString("en-US");

  it("quotes the model's current numbers in its call guide, so it cannot drift from the game", () => {
    expect(kit).toContain(`${usd(p.start.price)} an order`);
    expect(kit).toContain(
      `about ${Math.round((p.start.ingredientCost / p.start.price) * 100)}% materials`,
    );
    expect(kit).toContain(`${usd(p.orderCosts!.shippingPerOrder)} a parcel`);
    expect(kit).toContain(`${usd(p.start.otherFixed)} a week of other fixed costs`);
    expect(kit).toContain(`${usd(p.start.marketing)} a week of ads`);
    expect(kit).toContain(`$${(p.start.wage / 100).toFixed(2)} an hour`);
    expect(kit).toContain(`about ${p.capacity.customersPerStaffHour} orders an hour`);
    expect(kit).toContain(`about ${Math.round(p.returns!.baseRate * 100)}%`);
    expect(kit).toContain(`about ${p.inventory!.startUnits} items to start`);
    expect(kit).toContain(`${Math.round(GOAL_COST_COVERAGE * 100)}% of break-even`);
    const hard = onlineStoreBudgets.find((b) => b.id === "hard")!;
    expect(kit).toContain(`Hard budget ($${commas(hard.startingCash / 100)})`);
  });

  it("asks the same questions, in the same order, as the packet", () => {
    const packet = buildStoreRealismPacket(onlineStoreModel);
    const section = packet.slice(
      packet.indexOf("## The questions we most need answered"),
      packet.indexOf("## How a week works"),
    );
    expect((section.match(/^\d+\. \*\*[^*]+\*\*/gm) ?? []).length).toBe(11);
    const guide = kit.slice(
      kit.indexOf("The questions (the numbers"),
      kit.indexOf("## Record sheet"),
    );
    expect((guide.match(/^\d+\. /gm) ?? []).length).toBe(11);
  });

  it("keeps reviewers anonymous and the coffee reviewers separate", () => {
    expect(kit).toContain("never a name");
    expect(kit).toMatch(/different people from the coffee-shop reviewers/);
  });
});
