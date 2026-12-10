// The three reports as they run today: correct, but slow. Your fast versions in queries/ must
// return exactly the same rows, in the same order, for any data and any parameters.
// Run `npm run plans` to compare SQLite's plan for each slow report with yours.
import type { Params, ReportName } from "./shop-db.ts";

export type Report = {
  name: ReportName;
  /** The slow SQL. It names its parameters as :name. */
  slowSql: string;
  /** Example parameters. */
  params: Params;
  /** True when the fast version must also return its rows in order without a temporary sort. */
  noTempSort: boolean;
};

export const REPORTS: Report[] = [
  {
    // Customers in one country who spent at least :min_cents on paid orders from :from to :to
    // (both whole UTC dates, both included), biggest spenders first.
    name: "big-spenders",
    slowSql: `SELECT c.customer_id, c.name,
         (SELECT COUNT(*) FROM orders o
           WHERE o.customer_id = c.customer_id AND o.status = 'paid'
             AND date(o.ordered_at) BETWEEN :from AND :to) AS paid_orders,
         (SELECT SUM(o.total_cents) FROM orders o
           WHERE o.customer_id = c.customer_id AND o.status = 'paid'
             AND date(o.ordered_at) BETWEEN :from AND :to) AS spend_cents
       FROM customers c
       WHERE c.country = :country
         AND (SELECT SUM(o.total_cents) FROM orders o
               WHERE o.customer_id = c.customer_id AND o.status = 'paid'
                 AND date(o.ordered_at) BETWEEN :from AND :to) >= :min_cents
       ORDER BY spend_cents DESC, c.customer_id`,
    params: { country: "GB", from: "2026-03-01", to: "2026-03-31", min_cents: 50000 },
    noTempSort: false,
  },
  {
    // Paid orders and revenue for each UTC day from :from to :to (both included), oldest first.
    // Days with no paid orders are left out.
    name: "daily-revenue",
    slowSql: `SELECT date(ordered_at) AS day, COUNT(*) AS orders, SUM(total_cents) AS revenue_cents
       FROM orders
       WHERE status = 'paid' AND date(ordered_at) BETWEEN :from AND :to
       GROUP BY date(ordered_at)
       ORDER BY day`,
    params: { from: "2026-02-01", to: "2026-02-07" },
    noTempSort: false,
  },
  {
    // The support screen: one customer's 20 latest orders, found by email ignoring capitals.
    name: "customer-orders",
    slowSql: `SELECT o.order_id, o.ordered_at, o.status, o.total_cents
       FROM orders o
       JOIN customers c ON c.customer_id = o.customer_id
       WHERE lower(c.email) = lower(:email)
       ORDER BY o.ordered_at DESC, o.order_id DESC
       LIMIT 20`,
    params: { email: "Ana.Silva1175@Example.com" },
    noTempSort: true,
  },
];

export function report(name: ReportName): Report {
  return REPORTS.find((r) => r.name === name)!;
}
