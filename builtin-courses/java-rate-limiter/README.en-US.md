# Java 21 Concurrent Rate Limiter Lab

Build production-grade API rate-limiting components across 7 progressive exercises using JDK 21 and JUnit 5: fixed token bucket, steady timed refill, fixed and sliding windows, per-tenant isolation, virtual-thread load testing, and a composite dual-window limiter.

All JUnit 5 test sources live transparently inside your Workspace's `src/test/java/` directory. Click **Run checks** in CodeLab Studio to compile with `javac` and generate a structured report via the JUnit 5 Console Launcher (12-second timeout), or run the exact same suite in IntelliJ IDEA or your terminal.

## Workspace Setup & Usage {#workspace-setup}

When bound to an empty directory as a Workspace, CodeLab Studio copies a standard Java project layout:

```text
<workspace>/
├── pom.xml
└── src/
    ├── main/java/com/codelab/ratelimiter/
    │   ├── Clock.java
    │   ├── RateLimiter.java
    │   ├── RateLimitResult.java
    │   ├── TokenBucket.java              # Exercise 1
    │   ├── RefillingTokenBucket.java     # Exercise 2
    │   ├── FixedWindowLimiter.java       # Exercise 3
    │   ├── SlidingWindowLogLimiter.java  # Exercise 4
    │   ├── TenantRateLimiter.java        # Exercise 5
    │   ├── VirtualThreadLoadRunner.java  # Exercise 6
    │   └── CompositeRateLimiter.java     # Exercise 7
    └── test/java/com/codelab/ratelimiter/
        └── Ex1TokenBucketTest.java ... Ex7CompositeRateLimiterTest.java
```

Check the managed JDK 21 version:

```bash mode=oneshot
java -version
```

## Exercise 1: Thread-Safe Fixed Token Bucket {#ex-1}

Fix the capacity validation and concurrent decrement bugs in `TokenBucket` so single-threaded boundaries stay exact and high concurrency never over-allocates tokens.

Open `src/main/java/com/codelab/ratelimiter/TokenBucket.java` and complete the implementation:

- Throw `IllegalArgumentException` when constructor argument `capacity <= 0`.
- Guard `tryAcquire()` and `availableTokens()` with `synchronized` (or CAS).
- Decrement by 1 and return `true` only when `tokens > 0`; once exhausted, return `false` and keep the remaining balance at `0`.

**Verification:**

- All three test cases in `Ex1TokenBucketTest` pass (including the 64-thread concurrency test with zero over-allocation).

**Reflection:**

- What are the trade-offs between `synchronized` and an `AtomicInteger` CAS loop under heavy contention versus light contention?

## Exercise 2: Steady Timed-Refill Token Bucket {#ex-2}

Complete `RefillingTokenBucket` to refill tokens at a constant rate from an injectable `Clock` and calculate exact `retryAfterMillis` values when rejecting requests.

Open `src/main/java/com/codelab/ratelimiter/RefillingTokenBucket.java` and implement these rules:

- Constructor arguments: `capacity > 0`, `refillIntervalMillis > 0` (1 token added every `refillIntervalMillis` ms), and `Clock`.
- On each call to `tryAcquireResult()`, first add `(now - lastRefillMillis) / refillIntervalMillis` tokens capped at `capacity` and advance `lastRefillMillis`.
- If the balance is `> 0`, deduct 1 token and return `RateLimitResult(true, tokens, 0)`; otherwise return `RateLimitResult(false, 0, retryAfterMillis)`, where `retryAfterMillis = refillIntervalMillis - (now - lastRefillMillis)` (at least 1).

**Verification:**

- All three test cases in `Ex2RefillingTokenBucketTest` pass.

**Reflection:**

- Why should you advance `lastRefillMillis += added * refillIntervalMillis` instead of assigning `lastRefillMillis = now` directly?

## Exercise 3: Fixed Time-Window Counter {#ex-3}

Complete `FixedWindowLimiter` to permit at most `maxRequests` requests within each fixed time window of length `windowMillis`.

Open `src/main/java/com/codelab/ratelimiter/FixedWindowLimiter.java` and implement these rules:

- Compute the current window index as `windowIndex = now / windowMillis`.
- Reset the counter to `0` whenever entering a new window.
- If the current count is `< maxRequests`, increment it by 1 and return `RateLimitResult(true, maxRequests - count, 0)`; otherwise reject with `retryAfterMillis = (windowIndex + 1) * windowMillis - now`.

**Verification:**

- All three test cases in `Ex3FixedWindowLimiterTest` pass.

**Reflection:**

- Why can a fixed time window allow a boundary burst of up to 2x the configured limit right across a window edge?

## Exercise 4: Sliding Window Log Rate Limiter {#ex-4}

Complete `SlidingWindowLogLimiter` using a deque of recent request timestamps within the last `windowMillis` to eliminate fixed-window boundary bursts completely.

Open `src/main/java/com/codelab/ratelimiter/SlidingWindowLogLimiter.java` and implement these rules:

- On each call, evict all expired timestamps at the head of the deque where `ts <= now - windowMillis`.
- If the deque size is `< maxRequests`, append `now` and return `RateLimitResult(true, maxRequests - deque.size(), 0)`.
- Otherwise reject and return `retryAfterMillis = (deque.peekFirst() + windowMillis) - now`.

**Verification:**

- All three test cases in `Ex4SlidingWindowLogLimiterTest` pass.

**Reflection:**

- When a single window permits 100,000 requests, what memory challenge does a sliding window log face, and how do production systems approximate it with a sliding window counter?

## Exercise 5: Per-Tenant Isolated Concurrent Rate Limiter {#ex-5}

Complete `TenantRateLimiter` using `ConcurrentHashMap.computeIfAbsent` to assign each tenant an independent rate limiter without serializing all tenants behind one global lock.

Open `src/main/java/com/codelab/ratelimiter/TenantRateLimiter.java` and implement these rules:

- Throw `IllegalArgumentException` if `tenantId` is `null` or `trim().isEmpty()`.
- Trim `tenantId` and lazily create that tenant's dedicated `RateLimiter` via `ConcurrentHashMap.computeIfAbsent`.
- Quotas for distinct tenants must never interfere, and concurrent initialization for the same tenant must create only one limiter instance.

**Verification:**

- All three test cases in `Ex5TenantRateLimiterTest` pass.

**Reflection:**

- Under high-cardinality keys (such as millions of one-off client IP addresses), what problem occurs if a `ConcurrentHashMap` grows without eviction?

## Exercise 6: Java 21 Virtual-Thread Concurrent Load Runner {#ex-6}

Complete `VirtualThreadLoadRunner` using Java 21's `Executors.newVirtualThreadPerTaskExecutor()` to launch high-concurrency requests and tally allowed versus rejected counts.

Open `src/main/java/com/codelab/ratelimiter/VirtualThreadLoadRunner.java` and implement these rules:

- Throw `IllegalArgumentException` if `totalRequests < 0` or `limiter == null`.
- Submit `totalRequests` tasks to `Executors.newVirtualThreadPerTaskExecutor()`, using a `CountDownLatch` to align their start and amplify concurrency contention.
- Track `allowedCount` and `rejectedCount` with `AtomicInteger` and return `LoadSummary(totalRequests, allowedCount, rejectedCount)`.

**Verification:**

- All three test cases in `Ex6VirtualThreadLoadRunnerTest` pass.

**Reflection:**

- How does the JDK 21 virtual-thread scheduler behave differently when a virtual thread blocks inside a `synchronized` block versus a `ReentrantLock`?

## Exercise 7: Burst & Sustained Composite Rate Limiter {#ex-7}

Complete `CompositeRateLimiter` to enforce both a short-window burst cap and a long-window sustained cap without consuming either layer's quota when the other rejects.

Open `src/main/java/com/codelab/ratelimiter/CompositeRateLimiter.java` and implement these rules:

- Maintain two sliding-window timestamp queues (burst and sustained) coordinated atomically under one lock.
- On each call, evict expired timestamps from both queues and check capacity on both layers before recording anything.
- Only when both layers have room, record the current timestamp in both queues and return allowed (`remaining` is the minimum remaining capacity across both layers).
- If either layer is full, record nothing in either queue and return `retryAfterMillis` equal to the maximum wait time across the blocking layer(s).

**Verification:**

- All three test cases in `Ex7CompositeRateLimiterTest` pass.

**Reflection:**

- Without atomic "check both layers before deducting" semantics, what side effect happens when a client keeps getting rejected by the sustained window?
