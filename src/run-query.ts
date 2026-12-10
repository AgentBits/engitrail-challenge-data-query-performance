// Runs one of your reports with its example parameters: npm run query -- daily-revenue
import { report } from "./reports.ts";
import { applyIndexes, openShop, REPORT_NAMES, runQuery, type ReportName } from "./shop-db.ts";

const name = process.argv[2] as ReportName;
if (!REPORT_NAMES.includes(name)) {
  console.error(`usage: npm run query -- <${REPORT_NAMES.join(" | ")}>`);
  process.exit(1);
}
const db = openShop();
applyIndexes(db);
console.table(runQuery(db, name, report(name).params));
