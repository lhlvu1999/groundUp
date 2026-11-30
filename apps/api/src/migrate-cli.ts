import { openDb } from "./db";
import { migrate } from "./migrate";

const db = await openDb();
const applied = await migrate(db);
console.log(applied.length > 0 ? `applied: ${applied.join(", ")}` : "already up to date");
await db.close();
