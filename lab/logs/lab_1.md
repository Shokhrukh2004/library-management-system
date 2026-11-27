# Lab 1.1: A Crashed Database vs. a Frozen Database

## The setup

A library management app (Spring Boot + PostgreSQL), each in its own Docker container.

**Tool used:**

- **curl loop**: a simple "user" that sends 2 requests per second and gives up after 30 seconds.

**Normal behavior:** every request succeeds in about 10 ms.

I broke the database in two different ways while the "user" kept sending requests:

| | Command | What it simulates |
|---|---|---|
| **Crash** | `docker stop` | The database process dies |
| **Freeze** | `docker pause` | The database is alive but stops responding (like a hung server) |

---

## Test 1: Crash the database

**Result:** the user got **no answer at all**, and gave up after 30 seconds.

**What happened inside the app:**

- The app noticed **instantly** that the database was gone.
  When a process dies, the operating system closes its connections and the app gets a clear signal.
- But the app was configured to keep trying for **10 minutes** before showing an error.
  The user gave up long before that.

**Recovery:** when the database came back, the app recovered on its own. No restart needed.

---

## Test 2: Freeze the database

**Result:** the user saw **exactly the same thing**: no answer, gave up after 30 seconds.

**What happened inside the app:**

- This time there was **no signal**. The connections stayed open, but nothing answered.
- The app had to **wait and guess**: no answer within 5 seconds → assume the connection is dead.
- **The guess was wrong.** After I unfroze the database, a request that was still waiting
  completed successfully after 15 seconds. The database was never dead, only frozen.

---

## Comparison

| | Crash | Freeze |
|---|---|---|
| What the user saw | no answer for 30 s | no answer for 30 s |
| Did the app get a signal? | yes, instantly | no, only silence |
| How the app found out | immediately | by waiting and guessing |
| Was the app right? | yes | no, the database was alive |

---

## What I learned

**1. From the outside, "dead" and "frozen" look the same.**
The user had no way to tell them apart.

**2. Noticing a failure is not the same as reporting it.**
The app knew within a second that the database had crashed,
but its 10-minute timeout meant no error was ever shown.

**3. A crash only sends a signal if the machine survives.**
If the whole server loses power or the network cable is cut,
there's no signal at all. It looks exactly like a freeze.

**4. So in practice, systems detect failures with timeouts, and a timeout is a guess.**
Sometimes the guess is wrong.

**Next question (Lab 1.2):** how long should those timeouts be?