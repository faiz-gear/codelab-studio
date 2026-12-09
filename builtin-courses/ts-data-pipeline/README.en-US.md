# TypeScript Data Pipeline Lab

Build a multi-file TypeScript data-processing pipeline step by step: user filtering, raw event cleaning, deduplication and sorting, category aggregation, cursor pagination, fault-tolerant `Promise.allSettled` batching, and bounded-concurrency scheduling.

All unit test files live transparently inside your Workspace's `tests/` directory. Run automated Checks directly in CodeLab Studio (5-second timeout), or run `bun test` or `node --test` from your terminal or VS Code.

## Workspace Setup & Usage {#workspace-setup}

When bound to an empty directory as a Workspace, CodeLab Studio copies the Starter files:

```text
<workspace>/
├── package.json
├── tsconfig.json
├── src/
│   ├── types.ts        # Shared type definitions
│   ├── filter.ts       # Exercise 1
│   ├── normalize.ts    # Exercise 2
│   ├── dedup.ts        # Exercise 3
│   ├── aggregate.ts    # Exercise 4
│   ├── paginate.ts     # Exercise 5
│   ├── settled.ts      # Exercise 6
│   ├── concurrency.ts  # Exercise 7
│   └── pipeline.ts     # Exercise 8
└── tests/
    └── ex1-filter.test.ts ... ex8-pipeline.test.ts
```

Run the full test suite from the Workspace root:

```bash mode=oneshot
bun test
```

## Exercise 1: Adult User Filtering & Immutable Mapping {#ex-1}

Complete `getAdultNames` in `src/filter.ts` to select all users with `age >= 18` and return only their `name` strings without mutating the input array.

Run this chapter's tests to inspect failures:

```bash mode=oneshot
bun test tests/ex1-filter.test.ts
```

Open `src/filter.ts` and implement `getAdultNames(users: readonly UserRecord[]): string[]`:

- Keep records with `user.age >= 18` (age 18 counts as an adult).
- Map only `user.name`, preserving the original order.
- Always return a new array without mutating the `users` argument.

**Verification:**

- All three test cases in `tests/ex1-filter.test.ts` pass.

**Reflection:**

- How do chained `filter` + `map` calls compare with a single `for` loop in readability and intermediate array allocations?

## Exercise 2: Raw Event Cleaning & Field Normalization {#ex-2}

Complete `normalizeEvents` in `src/normalize.ts` to remove invalid records, normalize string fields, and clamp negative latency values to `0`.

Run the tests for this exercise:

```bash mode=oneshot
bun test tests/ex2-normalize.test.ts
```

Open `src/normalize.ts` and implement `normalizeEvents(events: readonly RawEvent[]): NormalizedEvent[]`:

- Trim `id` and `category` with `trim()`; drop the record if either is empty.
- Convert `category` to lowercase.
- Trim and lowercase each entry in `tags`, drop empty tags, and deduplicate while preserving first-seen order.
- Clamp `latencyMs < 0` to `0`.

**Verification:**

- All three test cases in `tests/ex2-normalize.test.ts` pass.

**Reflection:**

- Why should normalization live at the pipeline entry point instead of being scattered across downstream aggregation and pagination logic?

## Exercise 3: Deduplicate by ID & Keep Latest Event {#ex-3}

Complete `dedupKeepLatest` in `src/dedup.ts` to keep only the latest event per `id` and return results in a deterministic order.

Run the tests for this exercise:

```bash mode=oneshot
bun test tests/ex3-dedup.test.ts
```

Open `src/dedup.ts` and implement `dedupKeepLatest(events: readonly NormalizedEvent[]): NormalizedEvent[]`:

- For events sharing the same `id`, keep only the record with the largest `timestamp`.
- When `timestamp` values tie, keep the record that appeared later in the input (`>=`).
- Sort the output array ascending by `timestamp`, breaking ties ascending by `id` (lexicographical order).

**Verification:**

- All three test cases in `tests/ex3-dedup.test.ts` pass.

**Reflection:**

- Why must a tie-breaking rule be specified explicitly when two events share both `id` and `timestamp`?

## Exercise 4: Group by Category for Totals & Peak Latency {#ex-4}

Complete `summarizeByCategory` in `src/aggregate.ts` to compute record count, total amount, and peak latency per category.

Run the tests for this exercise:

```bash mode=oneshot
bun test tests/ex4-aggregate.test.ts
```

Open `src/aggregate.ts` and implement `summarizeByCategory(events: readonly NormalizedEvent[]): Record<string, CategorySummary>`:

- Track `count`, `totalAmount`, and `maxLatencyMs` for each category.
- Round summed amounts to two decimal places (`Math.round(sum * 100) / 100`) to avoid binary floating-point drift.
- Return an empty object `{}` when the input array is empty.

**Verification:**

- All three test cases in `tests/ex4-aggregate.test.ts` pass.

**Reflection:**

- Why does `0.1 + 0.2 !== 0.3` happen in JavaScript, and what advantages do integer cents provide in high-volume billing systems?

## Exercise 5: Deterministic Cursor Pagination {#ex-5}

Complete `paginateCursor` in `src/paginate.ts` to implement stable cursor-based pagination over items with unique `id` values.

Run the tests for this exercise:

```bash mode=oneshot
bun test tests/ex5-paginate.test.ts
```

Open `src/paginate.ts` and implement `paginateCursor<T extends { id: string }>(items: readonly T[], cursor: string | null, limit: number): Page<T>`:

- Throw `RangeError` if `limit < 1` or is not an integer.
- Start slicing from index `0` when `cursor` is `null`.
- When `cursor` is non-null, start slicing at the element right after `item.id === cursor`; if the cursor is not found, return an empty page (`items: []`, `nextCursor: null`, `hasMore: false`).
- Set `hasMore` to `true` and `nextCursor` to the last returned item's `id` when more items remain; otherwise set `nextCursor` to `null`.

**Verification:**

- All three test cases in `tests/ex5-paginate.test.ts` pass.

**Reflection:**

- Compared with `OFFSET / LIMIT`, how does cursor pagination avoid skipped or duplicated records while new rows are being inserted?

## Exercise 6: Fault-Tolerant Batch Collection with Promise.allSettled {#ex-6}

Complete `collectSettled` in `src/settled.ts` so successful results and failure messages are both collected even when some async tasks reject.

Run the tests for this exercise:

```bash mode=oneshot
bun test tests/ex6-settled.test.ts
```

Open `src/settled.ts` and implement `collectSettled<T, R>(items: readonly T[], worker: (item: T) => Promise<R>): Promise<BatchResult<R>>`:

- Execute all tasks concurrently with `Promise.allSettled` without short-circuiting on individual rejections.
- Populate `fulfilled` with all resolved values in input order.
- Populate `rejected` with string descriptions of each failure (`error.message` for `Error` instances, otherwise `String(reason)`).

**Verification:**

- All three test cases in `tests/ex6-settled.test.ts` pass.

**Reflection:**

- Which workloads are a better fit for `Promise.all` (fail-fast) versus `Promise.allSettled` (partial fault tolerance)?

## Exercise 7: Bounded-Concurrency Task Scheduler {#ex-7}

Complete `runWithConcurrency` in `src/concurrency.ts` to cap in-flight async tasks at `limit` while preserving strict input order in the output array.

Run the tests for this exercise:

```bash mode=oneshot
bun test tests/ex7-concurrency.test.ts
```

Open `src/concurrency.ts` and implement `runWithConcurrency<T, R>(items: readonly T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]>`:

- Throw `RangeError` if `limit < 1` or is not an integer.
- Ensure at most `limit` `worker` calls run concurrently at any moment.
- Return results aligned index-for-index with `items`, even if later tasks resolve first.

**Verification:**

- All three test cases in `tests/ex7-concurrency.test.ts` pass.

**Reflection:**

- How do a fixed worker-loop pulling from a shared index and a `Promise.race` pool differ in error handling?

## Exercise 8: Assemble the End-to-End Async Data Pipeline {#ex-8}

Complete `runDataPipeline` in `src/pipeline.ts` to connect normalization, deduplication, bounded-concurrency enrichment, and category aggregation into a final summary.

Run the tests for this exercise:

```bash mode=oneshot
bun test tests/ex8-pipeline.test.ts
```

Open `src/pipeline.ts` and compose the earlier modules inside `runDataPipeline`:

1. Call `normalizeEvents(raw)` to clean raw events.
2. Call `dedupKeepLatest` to deduplicate and sort by timestamp.
3. Call `runWithConcurrency(deduped, limit, enrich)` to enrich events under the concurrency cap.
4. Call `summarizeByCategory(enriched)` to aggregate category statistics.
5. Compute `topCategory`: the category with the largest total amount (breaking ties by lexicographically smallest category name, or `null` when no valid events remain).

**Verification:**

- All three test cases in `tests/ex8-pipeline.test.ts` pass.

**Reflection:**

- In a production data pipeline where one stage builds heavy backpressure, how would you refactor it into a streaming pipeline using `AsyncIterable`?
