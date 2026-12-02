# Python Data Cleaning & Order Analytics

Work through 6 progressive exercises built around a multi-module e-commerce order cleaning task using the Python standard library (`dataclass`, `Decimal`, `csv`) and `pytest --json-report`.

All test files live transparently inside your Workspace's `tests/` directory. Click **Run checks** in CodeLab Studio to trigger headless `pytest --json-report` grading (8-second timeout) and inspect per-case latency and `Expected vs Actual` assertion diffs directly.

## Workspace Setup & Usage {#workspace-setup}

When bound to an empty directory as a Workspace, CodeLab Studio copies the Starter project:

```text
<workspace>/
├── pyproject.toml
├── src/
│   ├── models.py       # Order / AnomalyReport data models
│   ├── cleaner.py      # Exercise 1
│   ├── csv_loader.py   # Exercise 2
│   ├── dedup.py        # Exercise 3
│   ├── analytics.py    # Exercise 4
│   ├── anomaly.py      # Exercise 5
│   └── report.py       # Exercise 6
└── tests/
    ├── conftest.py
    └── test_ex1_cleaner.py ... test_ex6_report.py
```

Run the full suite from the Workspace root:

```bash mode=oneshot
pytest -q
```

## Exercise 1: Filter Invalid Orders & Sum Totals by Category {#ex-1}

Complete `sum_valid_by_category` in `src/cleaner.py` to filter out invalid and cancelled orders and accumulate category totals accurately with `Decimal`.

Run the exercise tests to see failures:

```bash mode=oneshot
pytest -q tests/test_ex1_cleaner.py
```

Open `src/cleaner.py` and implement `sum_valid_by_category(orders: list[Order]) -> dict[str, Decimal]`:

- Ignore orders with `amount <= 0` or `status.strip().lower() == "cancelled"`.
- Normalize `category` with `strip().lower()`; skip empty categories.
- Accumulate amounts with `Decimal` and quantize each category total to two decimal places (`Decimal("0.01")`) using `ROUND_HALF_UP`.

**Verification:**

- All 3 test cases in `tests/test_ex1_cleaner.py` pass.

**Reflection:**

- Why is `Decimal` recommended over built-in binary `float` for monetary totals?

## Exercise 2: Parse & Validate Order CSV with Dataclasses {#ex-2}

Complete `parse_orders_csv` in `src/csv_loader.py` to parse CSV text into `Order` records while recording 1-based line numbers for malformed rows.

Run the tests for this exercise:

```bash mode=oneshot
pytest -q tests/test_ex2_csv_loader.py
```

Open `src/csv_loader.py` and implement `parse_orders_csv(csv_text: str) -> tuple[list[Order], list[int]]`:

- The header is `order_id,category,amount,status,created_at` (line 1); data rows start at line 2.
- Call `strip()` on every field; `order_id`, `category`, `status`, and `created_at` must all be non-empty, and `amount` must parse cleanly as a finite `Decimal` (not NaN or Infinity).
- Construct valid rows into `Order` objects appended to `orders`, and record the 1-based line number of invalid rows in `invalid_lines`.

**Verification:**

- All 3 test cases in `tests/test_ex2_csv_loader.py` pass.

**Reflection:**

- In batch ETL pipelines, why is it usually better to collect bad line numbers and keep processing rather than crashing on the very first malformed row?

## Exercise 3: Deduplicate Orders & Keep Latest State {#ex-3}

Complete `deduplicate_orders` in `src/dedup.py` to keep only the most recent record per `order_id` and return a stably sorted list.

Run the tests for this exercise:

```bash mode=oneshot
pytest -q tests/test_ex3_dedup.py
```

Open `src/dedup.py` and implement `deduplicate_orders(orders: list[Order]) -> list[Order]`:

- For records sharing an `order_id`, keep the one with the largest `created_at` (ISO-8601 string); on equal timestamps, keep the record appearing later in the input.
- Sort the returned list ascending by `(order.created_at, order.order_id)`.

**Verification:**

- All 3 test cases in `tests/test_ex3_dedup.py` pass.

**Reflection:**

- What risk arises if upstream timestamps mix different timezone offsets (such as `+08:00` and `Z`) and you compare them directly as strings?

## Exercise 4: Rank Top-N Categories by Spend {#ex-4}

Complete `top_categories` in `src/analytics.py` to return the top `top_n` categories ranked by valid order spend.

Run the tests for this exercise:

```bash mode=oneshot
pytest -q tests/test_ex4_analytics.py
```

Open `src/analytics.py` and implement `top_categories(orders: list[Order], top_n: int) -> list[tuple[str, Decimal]]`:

- Return an empty list `[]` immediately when `top_n <= 0`.
- Reuse `sum_valid_by_category(orders)` to aggregate valid category totals.
- Sort descending by total amount, breaking ties ascending by category name, and return the first `top_n` entries.

**Verification:**

- All 3 test cases in `tests/test_ex4_analytics.py` pass.

**Reflection:**

- When there are millions of categories and `top_n` is only 10, what time-complexity advantage does `heapq.nsmallest` have over a full `sorted`?

## Exercise 5: Detect Anomalous Amounts & Duplicate Orders {#ex-5}

Complete `detect_anomalies` in `src/anomaly.py` to flag non-positive amounts, duplicate order IDs, and high-value outliers in one pass.

Run the tests for this exercise:

```bash mode=oneshot
pytest -q tests/test_ex5_anomaly.py
```

Open `src/anomaly.py` and implement `detect_anomalies(orders: list[Order], threshold_multiplier: Decimal = Decimal("3")) -> AnomalyReport`:

- `negative_or_zero_ids`: deduplicated ascending list of `order_id`s where `amount <= 0`.
- `duplicate_ids`: deduplicated ascending list of `order_id`s appearing `>= 2` times in the input.
- `high_value_ids`: across valid orders (`amount > 0` and `status != "cancelled"`), compute the average amount `mean` and collect a deduplicated ascending list of `order_id`s where `amount > mean * threshold_multiplier`.

**Verification:**

- All 3 test cases in `tests/test_ex5_anomaly.py` pass.

**Reflection:**

- How do a `mean * multiplier` threshold and Median Absolute Deviation (MAD) behave differently in the presence of extreme outliers?

## Exercise 6: Assemble the End-to-End Order Analytics Report {#ex-6}

Complete `build_order_report` in `src/report.py` to combine CSV parsing, deduplication, category totals, top-N ranking, and anomaly detection into a unified report dictionary.

Run the tests for this exercise:

```bash mode=oneshot
pytest -q tests/test_ex6_report.py
```

Open `src/report.py` and implement `build_order_report(csv_text: str, top_n: int = 3) -> dict[str, object]`, returning a dictionary with these keys:

- `"valid_order_count"`: number of deduplicated valid orders (`amount > 0` and not `cancelled`)
- `"invalid_lines"`: list of invalid 1-based CSV line numbers
- `"totals_by_category"`: dictionary of deduplicated category totals
- `"top_categories"`: list of deduplicated top-N categories
- `"anomalies"`: `AnomalyReport` produced by running `detect_anomalies` on the parsed raw order list

**Verification:**

- All 3 test cases in `tests/test_ex6_report.py` pass.

**Reflection:**

- Why must anomaly detection run on the raw parsed orders before deduplication, while category totals must run after deduplication?
