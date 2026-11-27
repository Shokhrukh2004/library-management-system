# Lab 1.2: What Happens When the Database Network Is Slow?

## The setup

A library management app (Spring Boot + PostgreSQL) running in Docker.

**Tools used:**

- **Toxiproxy**: sits between the app and the database and makes the network slow on purpose.
- **curl loop**: a simple "user" that sends 2 requests per second and gives up after 30 seconds.

**Hikari** is the connection pool inside the app. It keeps database connections open
and checks that they're still alive before using them.

---

## Test 1: Add 2 seconds of network delay

**Expected:** every request takes about 2 seconds.

**Result:** every request took about **4 seconds**.

**Why:** each request talked to the database **twice**:

1. Hikari asked the database: "Are you alive?"
2. The app sent the actual query.

Each round trip cost 2 seconds, so 2 × 2 s = 4 s.

**Lesson:** on a slow network, every extra round trip adds the full delay.
Hidden round trips that cost nothing locally can double the response time.

---

## Test 2: Add 6 seconds of network delay

**Result:** users got **no answer at all** for 30 seconds.
Hikari logged *"Failed to validate connection"* and threw away all its connections.

**Why:** Hikari waits at most 5 seconds for the "are you alive?" answer.
The answer took 6 seconds, so Hikari decided the database was dead.

**But the database was healthy the whole time.** It was only slow.

**Lesson:** a timeout can't tell the difference between *slow* and *dead*.
And the log message was misleading: it suggested a configuration problem, not a slow network.

---

## The problem in the original config

| Setting | Original value | Problem |
|---|---|---|
| Wait for a database connection | **10 minutes** | Users waited, then gave up long before the app reported an error |
| Wait for a query answer | **forever** | A frozen database could block a request forever |

## The fix

I chose timeouts based on how long a user should wait: **at most about 5 seconds**.

| Setting | New value |
|---|---|
| "Are you alive?" check | 1 s |
| Wait for a database connection | 2 s |
| Wait for a query answer | 3 s |

---

## Test 3: Freeze the database (after the fix)

| | Before the fix | After the fix |
|---|---|---|
| What the user saw | no answer, gave up after 30 s | **clear error after 2 s** |

The app now fails **fast and clearly** instead of hanging.

---

## Test 4: 2 seconds of delay again (after the fix)

| | Before the fix | After the fix |
|---|---|---|
| What the user saw | success, after 4 s | **error, after 2 s** |

**This is the price of the fix.** A slow but working network now gives errors,
because 2 seconds is longer than the new 1-second "are you alive?" check.

---

## Conclusion

**There is no timeout that is always right.**

- **Too long:** users wait for a system that's already dead.
- **Too short:** a healthy but slow system gets treated as dead.

**How to choose:** measure how fast things normally are, then set the timeout
a safe margin above that. Never guess. A guess is how the 10-minute timeout got there.

For this app, the database is on the same network, where answers normally take under
1 millisecond. A 2-second delay means something is seriously wrong, so failing fast is
the right choice. For a database far away, or for slow reports, I'd choose longer timeouts.