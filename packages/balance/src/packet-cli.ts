/**
 * Writes the realism review packets (coffee shop and online store) from their models:
 * `pnpm playtest:packet`. With --check it exits 1 if a committed file is out of date.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { coffeeShopModel, onlineStoreModel } from "@groundup/content";
import { buildRealismPacket } from "./packet";
import { buildStoreRealismPacket } from "./packetStore";

const base = process.env.INIT_CWD ?? process.cwd();
const packets = [
  { file: "playtest/REALISM_PACKET.md", text: buildRealismPacket(coffeeShopModel) },
  {
    file: "playtest/REALISM_PACKET_ONLINE_STORE.md",
    text: buildStoreRealismPacket(onlineStoreModel),
  },
];

if (process.argv.includes("--check")) {
  let stale = false;
  for (const packet of packets) {
    const target = resolve(base, packet.file);
    const current = existsSync(target) ? readFileSync(target, "utf8") : "";
    if (current !== packet.text) {
      console.error(`${packet.file} is out of date. Run: pnpm playtest:packet`);
      stale = true;
    }
  }
  if (stale) process.exit(1);
  console.log("Realism packets are up to date.");
} else {
  for (const packet of packets) {
    const target = resolve(base, packet.file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, packet.text);
    console.log(`Wrote ${target}`);
  }
}
