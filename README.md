# EngiTrail data challenge: Make three slow reports fast

A practice challenge from the [EngiTrail](https://engitrail.com) data track. Level: **Advanced**.
Interview type: **coding**.

## The problem

An online shop's finance and support teams run three reports against its SQLite database many
times a day. They were fine at launch. Now the shop has thousands of customers and orders, every
report reads whole tables, and the support screen stalls while an agent is on the phone. Each report
returns the right rows, so nobody may change what they return: only how SQLite finds them.

The slow reports are in `src/reports.ts`. The shop's tables are in `data/tables.sql`, and
`openShop()` in `src/shop-db.ts` fills them with a few thousand made-up rows from a seeded random
generator, so you get the same rows on every run.

Your work:

1. **`schema/indexes.sql`**: add the indexes the reports need. **At most three**, and only
   `CREATE INDEX` statements: every index makes each insert slower and takes space, so one index
   that serves two reports beats two that serve one each. Don't change the tables or the data.
2. **`queries/big-spenders.sql`, `queries/daily-revenue.sql`, `queries/customer-orders.sql`**:
   a fast version of each report. Each must return **exactly the same rows, in the same order, with
   the same column names** as the slow one, for any data and any parameters. Copy the slow SQL from
   `src/reports.ts` and rewrite it.

The queries use named parameters (`:country`, `:from`, `:to`, `:min_cents`, `:email`); use the same
names. A query may leave a parameter out if it doesn't need it.

### The reports

All times are UTC, stored exactly as `YYYY-MM-DD HH:MM:SS`. `:from` and `:to` are whole dates
(`YYYY-MM-DD`), and both days are included in full.

| Report            | Returns                                                                                                                                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `big-spenders`    | `customer_id`, `name`, `paid_orders`, `spend_cents` for each customer in `:country` whose paid orders from `:from` to `:to` add up to at least `:min_cents`. Only `paid` orders count. Biggest `spend_cents` first, then `customer_id` ascending. A customer with no paid orders in the range never appears. |
| `daily-revenue`   | `day`, `orders`, `revenue_cents` for each day from `:from` to `:to` with at least one paid order, oldest first.                                                                                                                                                                                              |
| `customer-orders` | `order_id`, `ordered_at`, `status`, `total_cents` of the customer whose email equals `:email` ignoring capitals (the whole email, not a pattern): the 20 newest orders, newest first, and the larger `order_id` first when two share a time.                                                                 |

### What's slow, and what the plan must show

Run `npm run plans` to see SQLite's plan (`EXPLAIN QUERY PLAN`) for each slow report and for yours.
A step that starts with `SCAN` reads a whole table (or a whole CTE); `SEARCH ... USING INDEX` jumps
straight to the rows it needs; `CORRELATED ... SUBQUERY` runs again for every outer row;
`USE TEMP B-TREE` builds a temporary sort.

- **`big-spenders`** runs three correlated subqueries per customer, each wrapping `ordered_at` in
  `date()`. Rewrite it as one pass with a join and `GROUP BY`. Your plan: no step starts with
  `SCAN`, no `CORRELATED` step, and at least one `SEARCH ... USING INDEX`. A temporary sort for
  the `ORDER BY` is fine here (it orders by a total).
- **`daily-revenue`** filters on `date(ordered_at)`. A function around a column hides it from every
  index on that column. Rewrite the filter as a range on `ordered_at` itself. Your plan: no step
  starts with `SCAN`, and it searches an index by a range of `ordered_at` (the plan shows
  `ordered_at>?` and `ordered_at<?`). A temporary B-tree for the `GROUP BY` is fine.
- **`customer-orders`** filters on `lower(email)`. Look at how `email` is declared. Your plan: it
  searches an index by `email=?`, then an index by `customer_id=?`, with no step that starts with
  `SCAN` and **no** `USE TEMP B-TREE`: the index hands the orders over already in order.

Don't test or tune for wall-clock time: the plan is what EngiTrail checks.

## Constraints

- Only `schema/indexes.sql` and `queries/*.sql` are yours to write. Don't change `src/`, `data/` or
  the tests.
- `schema/indexes.sql` holds one to three `CREATE INDEX` statements and nothing else.
- Each fast query returns exactly what its slow query returns, for any rows: the same columns,
  names, values and order. EngiTrail inserts its own customers and orders and tries other
  parameters, so answers written into the query fail.
- Watch the edges: an order at `23:59:59` on `:to` counts, one at `00:00:00` the next day doesn't;
  refunded and cancelled orders never count; two customers can share a name.
- `node:sqlite` only, no packages.

## Done means

- `schema/indexes.sql` adds one to three indexes and changes nothing else.
- Each report returns the same rows as its slow version on any data and parameters, edges included.
- `big-spenders` searches indexes with no `SCAN` and no correlated subquery.
- `daily-revenue` searches an index by a range of `ordered_at`, with no `SCAN`.
- `customer-orders` searches by email and by customer with no `SCAN` and no temporary sort.
- The starter tests and the template's own tests pass, and `npm run typecheck` is clean.

## Getting started

New to this? You need [Node.js](https://nodejs.org) 22.18 or newer. Then:

```sh
npm ci
npm test                         # the starter tests fail until you write the indexes and queries
npm run typecheck
npm run plans                    # SQLite's plan for each slow report and for yours
npm run query -- daily-revenue   # your report's rows for its example parameters
```

1. On GitHub, click **Use this template** to make your own copy of this repository.
2. In EngiTrail, open the challenge and connect your copy.
3. Plan your approach on the challenge's Plan board, then build it on the branch EngiTrail
   creates and open a pull request.

When you submit, EngiTrail runs these tests plus extra checks of the same rules on the commit you
submit. Their code isn't shown, so build to the rules above rather than to the tests.
