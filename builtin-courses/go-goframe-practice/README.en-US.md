# Go & GoFrame Engineering Practice: From First Principles

Learning path: **Build the same Task Management API with the Go standard library first, migrate it to GoFrame, and verify that behavior stays identical before and after the migration.**

This way, for every framework component you adopt, you can explain what problem it solves, which underlying mechanism it relies on, and where to look when something fails.

Work through this manual in order. It assumes you already know Go syntax and concurrency basics, so it skips variables and loops; whenever you hit a gap, look up the specific question in context.

## Workspace Setup & Usage {#workspace-setup}

Before starting, choose an empty local directory as your learning Workspace (for example, `~/codelab-workspaces/go-goframe-learning/`). All exercise code, database migrations, and notes live inside that Workspace.

When bound to an empty directory, CodeLab Studio copies the Starter, which includes two runnable Go modules, visible tests, SQL migrations, and a requirements template. Existing non-empty directories keep their files intact. If you are reading the Markdown directly, create these files as you go.

```text
<workspace>/
├── REQUIREMENTS.md    # Requirements template for Exercise 0
├── task-api/          # Exercises 1-6: Go standard library implementation
└── task-api-gf/       # Exercises 7-9: GoFrame implementation
```

Confirm you are in the Workspace root:

```bash
pwd
```

Before creating the GoFrame project in Exercise 7, return to this Workspace root so both projects sit side by side.

## Learning Method: What "First Principles" Means Here {#first-principles}

At its core, a backend service receives input, reads or updates state according to rules, and returns a result. Real-world difficulty comes from a few stubborn facts:

- Input can be invalid.
- Multiple requests can mutate the same state concurrently.
- Processes exit and in-memory state disappears.
- A multi-step operation can fail halfway through.
- Clients can cancel requests or send duplicates.

Routing, validation, locks, databases, transactions, and `context` all grow out of these problems one by one.

Follow the same four steps in every Exercise:

1. **Predict first**: Decide what should happen in normal, error, and concurrent cases.
2. **Implement minimally**: Build only what the current Exercise needs.
3. **Verify with evidence**: Use HTTP responses, database records, or test output.
4. **Explain why**: Describe why your solution works without hiding behind framework jargon.

Never advance based on how much documentation you have read. Advance only when the Checks for the current step pass.

## Exercise 0: Write Down the System Rules {#ex-0}

Write a one-page specification before writing code.

The project is `task-api`, and the core model starts with three fields:

```go
type Task struct {
    ID     int64  `json:"id"`
    Title  string `json:"title"`
    Status string `json:"status"`
}
```

Rules:

- Trim leading and trailing whitespace from the title with `strings.TrimSpace` before checking length.
- The title length must be 1 to 100 Unicode code points, counted with `utf8.RuneCountInString`.
- New tasks start with status `pending`.
- Completed tasks have status `done`.
- Completing an already completed task returns that completed task without error.
- Reopening a completed task is out of scope for this version.

"Unicode code points" are not identical to visual grapheme clusters (a combined emoji can span multiple code points), but this rule is explicit and straightforward to test.

HTTP contract: successful single-item responses return the task object directly, list responses return a JSON array directly, and errors uniformly return `{"error":"error message"}`.

| Request | Success Result | Edge Cases to Handle |
|---|---|---|
| `POST /tasks` | `201`, returns the created task | Invalid title returns `400` |
| `GET /tasks/{id}` | `200`, returns the task | Missing task returns `404` |
| `GET /tasks` | `200`, returns array sorted by ID ascending | Returns `[]` when empty |
| `PATCH /tasks/{id}` | `200`, updates title and returns the task | Invalid title returns `400`; missing returns `404` |
| `POST /tasks/{id}/complete` | `200`, returns the completed task | Missing returns `404`; repeated calls succeed |
| `DELETE /tasks/{id}` | `204`, empty response body | Missing returns `404` |

Path IDs must be positive integers; malformed IDs return `400`. Internal server errors return `500` without exposing raw SQL, connection details, or stack traces to clients.

These status codes define the project's contract. What matters most is consistency and automated test coverage.

**Verification:** Without looking at code, write down the expected requests and responses for "create task -> fetch -> rename -> complete -> complete again -> delete".

**Reflection:** Why shouldn't "task not found" and "database unreachable" return the same error?

## Exercise 1: Complete a Single Request Round-Trip {#ex-1}

First understand the minimal components an HTTP service needs.

Create the project in your Workspace. If you already have the Starter, open `task-api/main.go` to inspect the health-check route and verify it with `go test ./...`.

```bash
mkdir task-api
cd task-api
go mod init example.com/task-api
```

Create `main.go`:

```go
package main

import (
    "encoding/json"
    "log"
    "net/http"
    "time"
)

func main() {
    mux := http.NewServeMux()
    mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
        w.Header().Set("Content-Type", "application/json; charset=utf-8")
        if err := json.NewEncoder(w).Encode(struct {
            Status string `json:"status"`
        }{Status: "ok"}); err != nil {
            log.Printf("write response: %v", err)
        }
    })

    srv := &http.Server{
        Addr:              "127.0.0.1:8080",
        Handler:           mux,
        ReadHeaderTimeout: 5 * time.Second,
    }
    log.Println("listening on http://127.0.0.1:8080")
    log.Fatal(srv.ListenAndServe())
}
```

The method-prefixed `"GET /healthz"` route pattern requires Go 1.22 or newer.

Start the server:

```bash
go run .
```

Run in another terminal:

```bash
curl -i http://127.0.0.1:8080/healthz
curl -i -X POST http://127.0.0.1:8080/healthz
curl -i http://127.0.0.1:8080/missing
```

**Verification:**

- The first request returns `200` and `{"status":"ok"}`.
- The second request returns `405`.
- The third request returns `404`.
- You can identify the status line, headers, and body in the output.

**Reflection:**

- What are `http.Server` and `http.ServeMux` each responsible for?
- Why must `Content-Type` be set before writing the response body?
- Does a healthy response from this endpoint prove the database is available?

The answer to the last question is no. Right now, this endpoint only proves the process can accept and answer HTTP requests.

## Exercise 2: Manage Tasks in Memory {#ex-2}

This stage introduces shared in-memory state only.

Start with:

```go
type Store struct {
    mu     sync.RWMutex
    nextID int64
    tasks  map[int64]Task
}
```

Implement the endpoints in order:

1. Create a task.
2. Get a single task.
3. List all tasks.
4. Update a task title.
5. Complete a task.
6. Delete a task.

Verify each endpoint with `curl`:

```bash
curl -i -X POST http://127.0.0.1:8080/tasks \
  -H 'Content-Type: application/json' \
  -d '{"title":"Learn Go HTTP services"}'
```

Note the returned ID, then test fetching and completing that task.

Pay attention to three concurrency and data boundaries:

- **Guard the full operation under the lock.** Assigning the next ID and inserting into the map must happen under the same write lock.
- **Do not expose mutable shared references.** Return task values on lookup; collect list items inside the lock, then unlock and sort.
- **Make list order deterministic.** Go map iteration order is randomized, so always sort tasks by ID ascending.

Next, enforce input validation boundaries:

- Limit request bodies to 16 KiB and return `413` when exceeded.
- Return `400` for malformed JSON.
- Enable `DisallowUnknownFields` to reject misspelled fields.
- After decoding one JSON object, decode again and expect `io.EOF` so trailing concatenated JSON is rejected.
- Reject empty titles, whitespace-only titles, and titles exceeding the rune limit.

Look up `http.MaxBytesReader` and `encoding/json.Decoder` with these concrete requirements in mind rather than reading the entire package top to bottom.

**Verification:**

- Complete the full Exercise 0 request flow.
- Multi-byte Unicode titles are counted by code points as specified.
- List responses are always sorted by ID ascending.
- Restarting the server clears all stored tasks.

Losing data on restart is expected here—it motivates introducing a database next.

**Reflection:** Even if ID increments used atomic operations, why is it still unsafe to read and write a Go `map` without a lock?

## Exercise 3: Separate Business Rules from HTTP {#ex-3}

Now decouple the domain rules so they can be called and tested independently.

When title validation, state transitions, map locking, and JSON encoding all live inside HTTP handlers, changing one concern risks breaking another. Organize the module like this:

```text
task-api/
├── main.go
└── internal/
    ├── task/
    │   ├── task.go
    │   ├── service.go
    │   ├── memory.go
    │   └── service_test.go
    └── httpapi/
        ├── handler.go
        └── handler_test.go
```

Responsibilities:

- `httpapi`: Parse HTTP requests, map domain errors to status codes, and write JSON.
- `task`: Title rules, task operations, and domain errors.
- `memory.go`: In-memory storage and synchronization.
- `main.go`: Wire dependencies, register routes, and start the server.

Start with concrete types and plain methods. Wait until the database implementation arrives in the next step before extracting small interfaces driven by real callers.

Define sentinel errors in the domain layer:

```go
var ErrNotFound = errors.New("task not found")
```

Check them in the HTTP layer with `errors.Is`. When adding context to an error, wrap with `%w` so the error chain stays inspectable.

Add tests covering:

- Whitespace-only titles are rejected.
- A 100-rune Unicode title is accepted while 101 runes are rejected.
- Looking up a missing ID returns `ErrNotFound`.
- Completing a task twice leaves status as `done`.
- Concurrent creates lose no tasks and assign distinct IDs.

Synchronize concurrency tests with `sync.WaitGroup` instead of guessing completion with `time.Sleep`. Use `httptest` for HTTP contract tests checking status codes and bodies.

Run:

```bash
go test -race ./...
```

**Verification:**

- Domain tests run without binding a network port.
- Both happy paths and key error paths have assertions.
- Concurrent tests pass cleanly under `-race`.

**Reflection:** Does a clean `-race` run prove your business operation is atomic? Give a counterexample.

## Exercise 4: Persist State Across Restarts {#ex-4}

This stage introduces SQL and `database/sql` with SQLite so you can focus on queries and persistence.

Install the SQLite driver:

```bash
go get modernc.org/sqlite@latest
```

Register the driver in code:

```go
import _ "modernc.org/sqlite"
```

Create your first migration file, such as `migrations/001_create_tasks.sql`:

```sql
CREATE TABLE tasks (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'done')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

Store schema definitions in versioned files so another developer can recreate the exact same database instead of relying on ad-hoc SQL run in a local terminal.

Replace the in-memory store step by step:

1. Open the database handle with `sql.Open`.
2. Verify connectivity with a timeout-bounded `PingContext`.
3. Implement create and get-by-ID queries.
4. Implement list queries with explicit `ORDER BY id ASC`.
5. Implement update, complete, and delete queries.
6. Re-run the existing HTTP acceptance requests.

For local SQLite practice, start with:

```go
db.SetMaxOpenConns(1)
```

This isolates variables first; multi-connection write contention and lock waiting can be studied later.

Key `database/sql` practices for this stage:

- `sql.DB` manages a connection pool, not a single connection.
- Always use parameter placeholders—never concatenate user input into SQL.
- Check query errors from `QueryRowContext(...).Scan(...)`.
- Close `rows` on multi-row queries and check `rows.Err()` after iteration.
- Check `RowsAffected` on updates and deletes to distinguish success from not found.
- Pass the caller's `ctx` into every database operation.

**Verification:**

- Create a task, stop the server, restart it, and verify the task persists.
- Titles containing single quotes save cleanly.
- List ordering stays ascending by ID.
- Database errors are logged while clients receive the contracted `500` response.

**Reflection:** Why does a successful `sql.Open` call not guarantee that the database is reachable?

## Exercise 5: Keep Multi-Write Actions Consistent {#ex-5}

This stage introduces database transactions.

Add a new business rule:

> The first time a task transitions from `pending` to `done`, record a completion event at the same time. Both writes must succeed together or fail together.

Design the event table:

```sql
CREATE TABLE task_events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id    INTEGER NOT NULL,
    kind       TEXT NOT NULL CHECK (kind = 'completed'),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (task_id, kind)
);
```

This exercise preserves historical events even if a task is later deleted, so it stores `task_id` without cascading deletes.

Consider the naive two-step sequence:

```text
Update task status to done
Insert completion event
```

If step 2 fails, the system is left with a completed task and no completion event. Merely checking errors on each SQL statement cannot undo the already committed first write.

Place both operations inside one transaction:

1. Begin a transaction.
2. Run a conditional update:

   ```sql
   UPDATE tasks
   SET status = 'done', updated_at = CURRENT_TIMESTAMP
   WHERE id = ? AND status = 'pending';
   ```

3. If one row was affected, insert the completion event.
4. If zero rows were affected, query the task to distinguish "already done" from "not found".
5. Roll back if any step fails.
6. Commit when all steps succeed, and check the commit error.

**Run every query and write inside the transaction on `tx`, never on `db`.** Especially with a single-connection pool, calling `db` while `tx` holds the only connection deadlocks waiting for a free connection.

Add a targeted regression test:

- Use an isolated test database.
- Create a pending task.
- Install a trigger in the test database that forces event inserts to fail.
- Invoke `Complete`.
- Assert that the task remains `pending` and no event row exists.

Also verify:

- Completing once writes exactly one event.
- Repeated completion adds no extra event.
- Concurrent completions of the same task produce exactly one event, and all returned errors are checked.

**Reflection:** What consistency problem does the transaction solve, and what additional layer of protection does `UNIQUE(task_id, kind)` provide?

## Exercise 6: Stop Work When Requests Stop {#ex-6}

This stage connects Go concurrency to the full request lifecycle.

Thread `context.Context` end to end:

```text
HTTP Request Context
         ↓
Business Method Context
         ↓
Database Operation Context
```

Service methods take `ctx` as their first parameter:

```go
func (s *Service) Complete(ctx context.Context, id int64) (Task, error)
```

Requirements:

- Obtain the request context from `r.Context()`.
- Propagate it down through service methods.
- Use `QueryContext`, `ExecContext`, and `BeginTx` for database calls.
- Always invoke the `cancel` function returned by timeout/deadline contexts (typically with `defer cancel()`).
- Never replace an incoming context with `context.Background()` mid-chain.

Run an observable cancellation experiment:

1. Temporarily add a dev route `/debug/wait`.
2. Simulate slow work with a timer.
3. Wait on both the timer and `ctx.Done()` in a `select`.
4. Cancel early from the client:

   ```bash
   curl --max-time 0.2 http://127.0.0.1:8080/debug/wait
   ```

5. Confirm the server logs cancellation and the handler exits early.
6. Remove the temporary route when finished.

Next, implement graceful shutdown: listen for exit signals, call `Server.Shutdown` with a timeout so in-flight requests finish, and then close the database.

Pair this step with the official Go guide on [canceling database operations](https://go.dev/doc/database/cancel-operations). Whether cancellation immediately aborts underlying database work also depends on driver and engine support.

**Verification:**

- Canceling from the client aborts simulated work promptly.
- On shutdown, the server stops accepting new requests and exits within the timeout.
- You can explain what creates every goroutine and what condition makes it exit.

## Exercise 7: Migrate the HTTP Layer to GoFrame {#ex-7}

You now have a working reference implementation to compare against.

Keep the standard-library version intact. If you already have the Starter, enter `task-api-gf`, run `go test ./...` to verify the initial contract, and then run `go run main.go`. If building from scratch, initialize the GoFrame project in the Workspace root.

```bash
go install github.com/gogf/gf/cmd/gf/v2@latest
export PATH="$(go env GOPATH)/bin:$PATH"

gf version
gf init task-api-gf -g example.com/task-api-gf
cd task-api-gf
go run main.go
```

Command references: [official GoFrame CLI installation](https://github.com/gogf/gf/tree/master/cmd/gf) and [`gf init` documentation](https://goframe.org/docs/cli/init).

Record the CLI version and commit `go.mod` and `go.sum` so builds remain reproducible throughout the lab.

Migration sequence:

1. Run the scaffold example to verify startup.
2. Locate the entry point, route registration, and config file.
3. Define request and response structs for creating a task.
4. Register the endpoint with GoFrame strict routing.
5. Delegate directly to your existing business logic.
6. Migrate the remaining endpoints one by one.

Define the create-task contract like this:

```go
type CreateReq struct {
    g.Meta `path:"/tasks" method:"post" tags:"Task" summary:"Create task"`
    Title  string `json:"title" v:"required#Title is required"`
}

type CreateRes struct {
    ID     int64  `json:"id"`
    Title  string `json:"title"`
    Status string `json:"status"`
}
```

`g.Meta` describes the route metadata and the `v` tag performs input validation. Keep trimming and rune-length rules in the business layer so no alternate caller can bypass them.

GoFrame strict-router handlers follow this signature:

```go
func(ctx context.Context, req *Request) (res *Response, err error)
```

Read the [GoFrame strict routing guide](https://goframe.org/docs/web/router-registering-strict-router-usage) to understand how parameter binding, automatic validation, handlers, and response middleware interact.

Pay special attention to the HTTP response contract:

- Inspect the default JSON envelope emitted by scaffolded response middleware.
- Preserve the exact response shapes and HTTP status codes from Exercise 0.
- Do not confuse an application `code` field in a JSON body with the HTTP status code.
- Re-verify previously rejected edge cases such as unknown JSON fields and trailing JSON payloads.

Write custom response middleware when needed so handler results and domain errors translate cleanly into the agreed HTTP contract.

**Verification:**

- The original acceptance requests pass unchanged after pointing only to the GoFrame address.
- Status codes `201`, `204`, `400`, `404`, and `500` match the contract.
- `204` responses have an empty body.
- You can trace a request end to end from ingress through binding, domain execution, and response serialization.

**Reflection:** Which boilerplate disappeared after migrating? Which responsibilities moved to the framework, and which rules still belong to your code?

## Exercise 8: Migrate to the GoFrame ORM {#ex-8}

Once the HTTP layer is stable, replace the data-access layer with GoFrame ORM (`gdb`).

Work through `gdb` in order:

1. Configure the database connection.
2. Register the SQLite driver.
3. Insert a task.
4. Query a task by ID.
5. Query an ordered task list.
6. Implement conditional updates and deletes.
7. Implement transactions.

Understand the underlying queries before reaching for DAO code generation. Generators reduce repetition, but you still need to verify whether the generated SQL is correct.

For every ORM call you write, answer:

- What SQL will it execute?
- Does the `WHERE` clause constrain the intended rows?
- Are selected columns and `ORDER BY` explicit?
- How does it behave when no row is found?
- How do you distinguish causes when `RowsAffected` is zero?
- Does this call run on a regular connection or the active transaction?

Keep the same transaction boundary for "complete task and insert event". GoFrame provides transaction closures: returning `nil` commits, returning an error rolls back, and callers must also inspect the error returned by the transaction method itself.

Reference: [GoFrame ORM transactions](https://goframe.org/docs/core/gdb-chaining-transaction).

**Verification:**

- Restart persistence checks continue to pass.
- Forcing event insertion to fail still rolls back the task status.
- Repeated and concurrent completions never create duplicate events.
- A single business transaction is never split across multiple separate transactions.

**Reflection:** Now that the calls are shorter, can you still accurately describe the exact SQL statements and transaction boundaries executed?

## Exercise 9: From "Runs on My Machine" to Deliverable {#ex-9}

Finish with configuration, request logging, and delivery verification.

Add three operational capabilities:

- **Configuration**: Make listen address, database path, and log level configurable.
- **Request logging**: Log request ID, method, path, status code, and latency; ensure internal errors carry enough detail to diagnose issues.
- **Runbook**: Provide clear steps to initialize a fresh database from an empty directory, launch the binary, run tests, and verify endpoints.

Review your layout alongside the [GoFrame project structure guide](https://goframe.org/docs/design/project-structure):

- Which external contracts live in `api`?
- Which HTTP orchestration belongs in `controller`?
- Which rules should stay reusable in the domain service?
- Where does data access happen?
- Which files are tool-generated and should be maintained by regeneration?

Organize packages around actual responsibilities. Introduce layers only when reuse or isolation warrants them—avoid thin pass-through layers that merely forward parameters.

Finally, run a clean-slate delivery check starting from a brand-new database file:

- Create the database by following your own runbook.
- Start the compiled binary.
- Exercise create, fetch, update, complete, repeat complete, and delete.
- Test invalid input and missing task IDs.
- Restart the process and verify persistence.
- Run the test suite with `-race`.
- Verify graceful shutdown.

When that full pass succeeds, the project is complete.

## Further Challenges: Add One Design-Shaping Problem at a Time {#further-challenges}

| Challenge | Design Question to Work Through | Done Criteria |
|---|---|---|
| Pagination & Filtering | As data grows, what breaks when returning every task at once? | Clear pagination boundaries and stable ordering |
| Users & Permissions | Where does identity come from, and which records can a user access? | User A cannot read or modify User B's tasks |
| Concurrent Edits | When two clients edit the same task, how do you detect lost updates? | Conditional version updates catch conflicts |
| Batch Operations | When processing many tasks at once, how much concurrency is safe? | Bounded concurrency, cancellation support, traceable errors |
| Deployment | How do config, data, and binary upgrades coordinate? | New environments boot from docs and data survives restarts |

## Study Log Template {#study-log-template}

Keep each entry to four items:

```text
Problem to solve today:
What I predicted would happen:
Actual evidence observed:
What I revised in my mental model:
```

Once you can derive implementations from concrete failure modes—duplicate requests, concurrent writes, partial failures, process restarts—and prove behavior with tests, you have the foundation to build Go services independently. GoFrame then becomes a tool for structuring and reducing engineering boilerplate.

## Verification Scope of Manual Examples {#verification-scope}

While authoring this manual, the `/healthz` example was run directly to verify JSON responses, `405`, and `404`. GoFrame commands and mechanics were verified against official documentation; local GoFrame module downloads timed out on the authoring host at the time of writing.

## Automated Checks & Test Coverage {#automated-checks-coverage}

Exercise 0 uses Self-Checks and manual completion. Exercises 1–2 verify live HTTP requests; Exercises 3–9 require running and passing the Go test cases listed below rather than passing on the Starter health check alone. You can inspect test code and Reference Solutions file by file in the comparison dialog, and once merged into your Workspace you can also run `go test -json -race ./...` in an external IDE.

| Exercise | Required Test Cases |
| --- | --- |
| 3 | `TestTitleRules`, `TestCompleteIsIdempotent`, `TestConcurrentCreatesAssignDistinctIDs`, `TestTaskHTTPContract` |
| 4 | `TestTasksSurviveReopeningSQLite` |
| 5 | `TestTasksSurviveReopeningSQLite`, `TestCompletionRollsBackAndFiresOnlyOnce` |
| 6 | `TestCanceledContextStopsTheStore`, `TestCompletionRollsBackAndFiresOnlyOnce` |
| 7 | `TestGoFrameTaskHTTPContract` |
| 8–9 | `TestTasksSurviveReopeningORM`, `TestCompletionRollsBackAndFiresOnlyOnce` |

Exercise 9 also checks that a delivery `README.md` and standalone config file exist. Self-Checks assist learning without blocking completion by default; once automated Checks pass, Exercise completion remains sticky while subsequent failed reruns update only the latest Check Results.
