# Lab 1.3: Load Balancing with nginx

## The setup

I ran a library management app (Spring Boot + PostgreSQL) in Docker and tested it under load.

**Tools used:**

- **k6**: a load-testing tool. It simulates many users sending requests at the same time.
- **nginx**: sits in front of the app. It receives all requests and passes them on to the app.
- **Toxiproxy**: sits between users and the app and makes the network slow on purpose.

**Important:** everything ran on one laptop. The numbers are for comparing setups,
not the real capacity of the app.

**How to read the numbers:**

- **median**: half of the requests were faster than this
- **p95**: 95% of requests were faster than this (1 in 20 users waited longer)
- **max**: the slowest single request

---

## Experiment 1: Does nginx protect the app from slow uploads?

### The idea

Imagine some users uploading data over a very slow internet connection.
The app has 200 worker threads. Each upload keeps one thread busy until all the data
has arrived. If many slow uploads arrive at once, all threads are stuck,
and normal users have to wait.

### What I sent

**Group 1: 250 slow uploaders**
- Each sends a 100 KB request to create a book.
- Toxiproxy limits their speed to 10 KB per second, so each upload takes about 10 seconds.
- The request has an empty title on purpose, so the app rejects it and nothing is saved.

**Group 2: 10 normal readers**
- They request the list of books.
- Their connection is fast (no Toxiproxy).

I ran this twice:

- **Run A:** users connect directly to the app.
- **Run B:** users connect through nginx.

### Results (normal readers only)

| | Run A: no nginx | Run B: with nginx |
|---|---|---|
| Requests completed in 30 s | 3,150 | **346,589** |
| median | 1 ms | 0.8 ms |
| p95 | 14 ms | 1.25 ms |
| max | **10.2 s** | **24 ms** |
| errors | 0 | 0 |

### What it means

**Without nginx**, the app's threads were busy waiting for slow uploads.
Some readers had to wait up to 10 seconds just to see the list of books.

**With nginx**, nginx collected each slow upload completely before passing it to the app.
The app only received complete requests, so its threads were never stuck waiting.
Readers completed 110× more requests, and the slowest one took 24 ms instead of 10 seconds.

---

## Experiment 2: Do three copies of the app handle more traffic than one?

### The idea

Instead of one app, I ran three identical copies.
nginx spread the requests across them: request 1 to copy 1, request 2 to copy 2, and so on.

### What I sent

- 50 users requesting the list of books, nonstop, for 20 seconds.
- All requests went through nginx.

### Results

| | Requests per second | median | p95 | max |
|---|---|---|---|---|
| 1 copy | **23,880** | 2.1 ms | 3.2 ms | 14 ms |
| 3 copies (just started) | 17,408 | 2.8 ms | 5.9 ms | 237 ms |
| 3 copies (warmed up) | 21,325 | 2.3 ms | 3.7 ms | 26 ms |

### What it means

**Three copies were slower than one.**

The laptop's CPU was already almost 100% busy.
Three copies had to share the same CPU, and running three Java programs costs extra.

Freshly started copies were even slower, because Java needs some time to warm up
and optimize its code.

**Lesson:** more copies only help when each copy gets its own CPU,
for example its own machine.

---

## Experiment 3: What happens when one copy crashes?

### What I did

- 50 users requesting the list of books for 40 seconds, through nginx, with three copies running.
- After about 15 seconds, I stopped one copy.

### Results

| | Errors | Slowest request |
|---|---|---|
| nginx default settings | **0** | **22.6 s** |
| nginx with a 1-second connection timeout | **0** | **1.0 s** |

### What it means

**No user saw an error.**
When a request to the dead copy failed, nginx automatically sent it to another copy.

**But one user waited 22.6 seconds.**
nginx regularly checks whether the dead copy is back, and by default it waits up to
60 seconds for a connection. One unlucky request got stuck in that wait.

After I set the connection timeout to 1 second, the slowest request took exactly 1 second.

**Lesson:** failover is only as fast as its timeout.

---

## A problem I found along the