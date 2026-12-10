import { expect, it } from "vitest";
import { REPORTS } from "../../../src/reports";
import {
  applyIndexes,
  openShop,
  queryPlan,
  querySql,
  runQuery,
  runSql,
} from "../../../src/shop-db";

function indexedShop() {
  const db = openShop();
  applyIndexes(db);
  return db;
}

it("each fast report returns the same rows as the slow one for its example", () => {
  const db = indexedShop();
  for (const r of REPORTS)
    expect(runQuery(db, r.name, r.params), r.name).toEqual(runSql(db, r.slowSql, r.params));
});

it("daily-revenue searches an index instead of reading the whole orders table", () => {
  const db = indexedShop();
  const r = REPORTS.find((x) => x.name === "daily-revenue")!;
  const plan = queryPlan(db, querySql(r.name), r.params);
  expect(plan.join("\n")).toMatch(/SEARCH orders USING (COVERING )?INDEX/);
  for (const step of plan) expect(step).not.toMatch(/^SCAN/);
});

it("customer-orders needs no temporary sort", () => {
  const db = indexedShop();
  const r = REPORTS.find((x) => x.name === "customer-orders")!;
  for (const step of queryPlan(db, querySql(r.name), r.params))
    expect(step).not.toMatch(/TEMP B-TREE/);
});
