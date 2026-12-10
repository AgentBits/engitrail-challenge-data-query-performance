// The shop database and the helpers that run your files. You don't need to change this file: your
// work is schema/indexes.sql and the three files in queries/.
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { pick, randomInt, seededRandom } from "./random.ts";

export const REPORT_NAMES = ["big-spenders", "daily-revenue", "customer-orders"] as const;
export type ReportName = (typeof REPORT_NAMES)[number];
export type Row = Record<string, string | number | null>;
export type Params = Record<string, string | number>;
export type SeedOptions = { seed?: number; customers?: number; orders?: number };

const COUNTRIES = ["GB", "US", "DE", "FR", "IE", "NL"] as const;
const FIRST = ["Ana", "Ben", "Chen", "Dara", "Eli", "Fatima", "Gus", "Hana", "Ivo", "Jo", "Kemi"];
const LAST = ["Silva", "Okafor", "Novak", "Park", "Reyes", "Shah", "Tanaka", "Weber", "Young"];
const STATUSES = ["paid", "paid", "paid", "paid", "paid", "paid", "paid", "paid", "refunded"];

/** The SQL with its comments removed and trimmed: "" means nothing has been written yet. */
export function sqlCode(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/--.*$/gm, "")
    .trim();
}

/**
 * A fresh in-memory shop: the tables from data/tables.sql, filled by seedShop. The same options
 * always give the same rows. Defaults: seed 1, 2000 customers, 8000 orders.
 */
export function openShop(options: SeedOptions = {}): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(readFileSync(new URL("../data/tables.sql", import.meta.url), "utf8"));
  seedShop(db, options);
  return db;
}

/** Inserts made-up customers and orders, from 2026-01-01 to 2026-06-30, chosen by the seed. */
export function seedShop(db: DatabaseSync, options: SeedOptions = {}): void {
  const { seed = 1, customers = 2000, orders = 8000 } = options;
  const random = seededRandom(seed);
  const addCustomer = db.prepare(
    "INSERT INTO customers (customer_id, name, email, country) VALUES (?, ?, ?, ?)",
  );
  const addOrder = db.prepare(
    "INSERT INTO orders (customer_id, ordered_at, status, total_cents) VALUES (?, ?, ?, ?)",
  );
  const start = Date.UTC(2026, 0, 1);
  const span = Date.UTC(2026, 6, 1) - start;
  db.exec("BEGIN");
  for (let id = 1; id <= customers; id++) {
    const first = pick(random, FIRST);
    const last = pick(random, LAST);
    // Some sign-up forms kept the capitals people typed.
    const local = random() < 0.3 ? `${first}.${last}${id}` : `${first}.${last}${id}`.toLowerCase();
    addCustomer.run(id, `${first} ${last}`, `${local}@example.com`, pick(random, COUNTRIES));
  }
  for (let n = 0; n < orders; n++) {
    // Whole seconds, so many orders share a day and some share a second.
    const at = new Date(start + Math.floor(random() * (span / 1000)) * 1000);
    const status = random() < 0.05 ? "cancelled" : pick(random, STATUSES);
    addOrder.run(
      randomInt(random, 1, customers),
      at.toISOString().slice(0, 19).replace("T", " "),
      status,
      randomInt(random, 2, 900) * 50,
    );
  }
  db.exec("COMMIT");
}

/** Runs schema/indexes.sql. A file with only comments throws "schema/indexes.sql isn't written yet". */
export function applyIndexes(db: DatabaseSync): void {
  const sql = readFileSync(new URL("../schema/indexes.sql", import.meta.url), "utf8");
  if (sqlCode(sql) === "") throw new Error("schema/indexes.sql isn't written yet");
  db.exec(sql);
}

/** Only the parameters the SQL names (as :name), so a query may leave one out. */
export function usedParams(sql: string, params: Params): Params {
  const code = sqlCode(sql);
  return Object.fromEntries(
    Object.entries(params).filter(([name]) => new RegExp(`:${name}(?![A-Za-z0-9_])`).test(code)),
  );
}

/** Runs one SQL statement with named parameters (:name) and returns its rows as plain objects. */
export function runSql(db: DatabaseSync, sql: string, params: Params = {}, label = "query"): Row[] {
  if (sqlCode(sql) === "") throw new Error(`${label} isn't written yet`);
  return db
    .prepare(sql)
    .all(usedParams(sql, params))
    .map((row) => ({ ...row }) as Row);
}

/** The SQL in queries/<name>.sql. */
export function querySql(name: ReportName): string {
  return readFileSync(new URL(`../queries/${name}.sql`, import.meta.url), "utf8");
}

/** Runs queries/<name>.sql against the database. */
export function runQuery(db: DatabaseSync, name: ReportName, params: Params): Row[] {
  return runSql(db, querySql(name), params, `queries/${name}.sql`);
}

/** The steps SQLite plans for a query (EXPLAIN QUERY PLAN), one line each. */
export function queryPlan(db: DatabaseSync, sql: string, params: Params = {}): string[] {
  return runSql(db, `EXPLAIN QUERY PLAN ${sql}`, params).map((row) => String(row.detail));
}
