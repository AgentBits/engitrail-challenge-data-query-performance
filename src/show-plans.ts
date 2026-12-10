// Prints SQLite's plan for each slow report and for your version: npm run plans
import { REPORTS } from "./reports.ts";
import { applyIndexes, openShop, queryPlan, querySql, sqlCode } from "./shop-db.ts";

const db = openShop();
try {
  applyIndexes(db);
} catch (error) {
  console.log(`(no indexes yet: ${(error as Error).message})\n`);
}
for (const r of REPORTS) {
  console.log(`${r.name}, slow:`);
  for (const step of queryPlan(db, r.slowSql, r.params)) console.log(`  ${step}`);
  const sql = querySql(r.name);
  console.log(`${r.name}, yours:`);
  if (sqlCode(sql) === "") console.log("  (queries/" + r.name + ".sql isn't written yet)");
  else for (const step of queryPlan(db, sql, r.params)) console.log(`  ${step}`);
  console.log("");
}
