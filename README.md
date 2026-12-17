# etcd Practice

A hands-on lab for learning distributed coordination with [etcd](https://etcd.io) and Node.js.

The goal is to understand the primitives that systems like Kubernetes and Kafka are built on, such as watches, leases, distributed locks, leader election and quorum. Each one is learned by running it, breaking it and watching what happens.

## Why etcd

etcd is a strongly consistent, distributed key-value store that uses the Raft consensus algorithm. It is the source of truth for every Kubernetes cluster, and the coordination patterns it provides show up across distributed systems:

| Concept | Where it shows up |
|---|---|
| Watches | Kubernetes controllers reacting to resource changes |
| Leases (TTL) | Service liveness, session expiry |
| Compare-and-swap | Optimistic concurrency, safe updates |
| Leader election | `kube-controller-manager`, `kube-scheduler`, Kafka controllers |
| Raft quorum | etcd clusters, Kafka KRaft, Consul |

## Learning Path

Each step is small and has a clear outcome. For each concept, it is built **by hand** first, then compared with the **library** version.

| # | Step | Outcome |
|---|---|---|
| 1 | **Watch keys:** a Node watcher reacts to changes made by a writer or the UI | etcd pushes changes to watchers |
| 2 | **Leases and compare-and-swap:** TTL keys, conditional writes, hand-built leader election with a fencing token | The building blocks of locks and elections |
| 3 | **Distributed lock (library):** unsafe vs locked shared counter | Mutual exclusion across processes |
| 4 | **Distributed lock (by hand):** CAS + lease + watch, no polling | How a lock waits without busy retries |
| 5 | **Leader election (library):** `campaign()` compared with the hand-built version | What the abstraction does for you |
| 6 | *Optional:* **Election with a queue (by hand):** each node watches only the one in front | Avoiding the thundering herd. Skipped: covered by step 5 (running `campaign()`, the queue monitor and reading the library source) |
| 7 | **Watch from a revision:** catch up on changes missed while offline | How controllers recover after a restart |
| 8 | **Raft cluster:** run 3 etcd nodes, see etcd's own leader and Raft term from Node | Two elections at two levels: etcd's and the app's |
| 9 | **Quorum and failure:** kill 1 node, then 2, while elections and locks are running | Why writes and lease renewals stop without a majority |
| 10 | **Connect the dots:** Kubernetes Lease API, Kafka KRaft | Recognize the same patterns in production systems |
| 11 | **Postgres HA with Patroni:** 3 Postgres nodes elect a primary through the etcd cluster; kill the primary | Leases, CAS, watch, quorum and self-fencing on a real database |

## Progress

- [x] Step 1: Watch keys
- [x] Step 2: Leases and compare-and-swap
- [x] Step 3: Distributed lock (library)
- [x] Step 4: Distributed lock (by hand)
- [x] Step 5: Leader election (library)
- [x] ~~Step 6: Election with a queue (by hand)~~ (optional, skipped: covered by step 5)
- [x] Step 7: Watch from a revision
- [ ] Step 8: Raft cluster
- [ ] Step 9: Quorum and failure
- [ ] Step 10: Connect the dots
- [ ] Step 11: Postgres HA with Patroni

## Prerequisites

- [Docker](https://www.docker.com) with Docker Compose
- [Node.js](https://nodejs.org) 18+

## Getting Started

Start etcd and the web UI:

```bash
docker compose up -d
```

Install dependencies (the [`etcd3`](https://www.npmjs.com/package/etcd3) client):

```bash
npm install
```

Open the UI at [http://localhost:8002](http://localhost:8002) and add a connection with host `etcd` and port `2379`. The UI runs inside Docker, so it reaches etcd by its service name rather than `localhost`.

| Service | Purpose | Address |
|---|---|---|
| etcd | Single etcd node (v3.6) | `localhost:2379` |
| etcd-workbench | Web UI for browsing and editing keys | [localhost:8002](http://localhost:8002) |

Stop everything with `docker compose down`, or `docker compose down -v` to also delete the data.

## Running a Step

Each step lives in its own folder and runs as separate Node processes. Start any watcher or monitor first, then run the others in separate terminals.

**Step 1: Watch keys**

```bash
node 01-watch/watcher.js    # terminal 1: start watching first
node 01-watch/writer.js     # terminal 2: make changes
```

**Step 2: Leases and compare-and-swap**

```bash
# Leases: stop a service with Ctrl+C (instant) or kill -9 (after the 5s TTL)
node 02-lease/monitor.js
node 02-lease/service.js node-1

# Compare-and-swap: only one process can claim the 'leader' key
for i in 1 2 3 4 5; do node 02-lease/claim.js racer-$i & done; wait

# Hand-built leader election: kill the leader and another takes over
node 02-lease/elect.js node-1
node 02-lease/elect.js node-2
node 02-lease/elect.js node-3
```

**Step 3: Distributed lock**

Five workers increment a shared counter 5 times each (expected result: 25). Delete the `counter` key between runs.

```bash
# Without a lock: increments get lost
for i in 1 2 3 4 5; do node 03-lock/counter-unsafe.js worker-$i & done; wait

# With a lock: always 25
for i in 1 2 3 4 5; do node 03-lock/counter-locked.js worker-$i & done; wait
```

**Step 4: Distributed lock (by hand)**

Same counter, using a hand-built lock that watches for the release instead of retrying in a loop. Try `kill -9` on the lock holder: the others continue once its lease expires.

```bash
for i in 1 2 3 4 5; do node 04-my-lock/counter.js worker-$i & done; wait
```

**Step 5: Leader election (library)**

Each node writes its own key and waits in line: only the next node wakes up when the leader goes away. `queue.js` only displays the line; the election works without it.

```bash
node 05-campaign/queue.js                                          # terminal 1: watch the queue
for i in 1 2 3; do node 05-campaign/elect.js node-$i & done; wait  # terminal 2
```

**Step 7: Watch from a revision**

The watcher saves the last revision it processed and resumes from it after a restart, so nothing is missed. If that history was compacted, it reloads the current state (LIST) and watches from there, like Kubernetes after `410 Gone`.

```bash
node 07-resume-watch/watcher.js     # start, then Ctrl+C
node 01-watch/writer.js             # change keys while the watcher is down
node 07-resume-watch/watcher.js     # restart: replays every missed change

# Too old: stop the watcher, run the writer, compact the history, then restart the watcher
node 07-resume-watch/compact.js
```

## Project Structure

```
.
├── docker-compose.yml   # etcd + etcd-workbench UI
├── 01-watch/
│   ├── watcher.js       # prints every change under config/
│   └── writer.js        # puts, updates and deletes keys under config/
├── 02-lease/
│   ├── service.js       # registers itself with a 5s lease and keeps it alive
│   ├── monitor.js       # shows services going up and down
│   ├── claim.js         # claims 'leader' with compare-and-swap
│   └── elect.js         # lease + CAS + watch: automatic failover with fencing token
├── 03-lock/
│   ├── counter-unsafe.js   # read-modify-write without a lock: lost updates
│   └── counter-locked.js   # same, inside a distributed lock: always correct
├── 04-my-lock/
│   ├── my-lock.js       # lock by hand: lease + CAS + watch (no polling)
│   └── counter.js       # the counter using my-lock.js
├── 05-campaign/
│   ├── elect.js         # leader election with the library's campaign() (queue-based)
│   └── queue.js         # monitor: prints the election queue ordered by create revision
├── 07-resume-watch/
│   ├── watcher.js       # list + watch from the last revision, relist when compacted
│   └── compact.js       # compacts etcd's history to trigger "too old"
└── package.json
```

## Resources

- [etcd documentation](https://etcd.io/docs/latest/)
- [In Search of an Understandable Consensus Algorithm (Raft paper)](https://raft.github.io/raft.pdf)
- [The Secret Lives of Data: Raft visualization](https://thesecretlivesofdata.com/raft/)
- [Kubernetes: Coordinated Leader Election](https://kubernetes.io/docs/concepts/cluster-administration/coordinated-leader-election/)
- [Patroni documentation](https://patroni.readthedocs.io/)
- [KIP-500: Replace ZooKeeper with a Self-Managed Metadata Quorum](https://cwiki.apache.org/confluence/display/KAFKA/KIP-500%3A+Replace+ZooKeeper+with+a+Self-Managed+Metadata+Quorum)
