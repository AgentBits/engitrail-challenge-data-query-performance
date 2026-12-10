import { expect, it } from "vitest";
import { REPORTS } from "../src/reports";
import { openShop, queryPlan, runSql, sqlCode, usedParams } from "../src/shop-db";

it("generates the same shop for the same seed, and a different one for another", () => {
  const rows = (seed: number) =>
    runSql(
      openShop({ seed, customers: 50, orders: 200 }),
      "SELECT * FROM orders ORDER BY order_id",
    );
  expect(rows(3)).toEqual(rows(3));
  expect(rows(3)).not.toEqual(rows(4));
  expect(rows(3)).toHaveLength(200);
});

it("seeds a few thousand rows by default", () => {
  const db = openShop();
  expect(runSql(db, "SELECT COUNT(*) AS n FROM customers")).toEqual([{ n: 2000 }]);
  expect(runSql(db, "SELECT COUNT(*) AS n FROM orders")).toEqual([{ n: 8000 }]);
});

it("every slow report returns rows for its example parameters", () => {
  const db = openShop();
  for (const r of REPORTS)
    expect(runSql(db, r.slowSql, r.params).length, r.name).toBeGreaterThan(0);
});

it("binds only the parameters a query names, and spots a file with only comments", () => {
  expect(usedParams("SELECT :a, :ab -- :c", { a: 1, ab: 2, c: 3, b: 4 })).toEqual({ a: 1, ab: 2 });
  expect(sqlCode("-- later\n/* maybe */\n")).toBe("");
  expect(() => runSql(openShop({ customers: 1, orders: 0 }), "-- todo", {}, "x.sql")).toThrow(
    "x.sql isn't written yet",
  );
});

it("shows that the slow reports read whole tables today", () => {
  const db = openShop({ customers: 10, orders: 10 });
  for (const r of REPORTS)
    expect(queryPlan(db, r.slowSql, r.params).some((step) => step.startsWith("SCAN"))).toBe(true);
});
