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

Each step is small and has a clear outcome.

| # | Step | Outcome |
|---|---|---|
| 1 | **Watch keys:** a Node watcher reacts to changes made by a writer or the UI | etcd is a key-value store that notifies on change |
| 2 | **Leases and compare-and-swap:** TTL keys and conditional writes | Understand the building blocks of locks and elections |
| 3 | **Distributed lock:** multiple processes, one critical section | Mutual exclusion across processes |
| 4 | **Leader election:** same script, multiple processes | Failover behavior and the TTL tradeoff |
| 5 | **Watch from a revision:** catch up on changes missed while offline | How controllers recover after a restart |
| 6 | **Build your own election:** using only leases and transactions | How the abstractions work internally |
| 7 | **Quorum and failure:** 3-node cluster, kill 1, then 2 | Why writes stop without a majority |
| 8 | **Connect the dots:** Kubernetes leases, Kafka KRaft | Recognize the same patterns in production systems |

## Progress

- [x] Step 1: Watch keys
- [x] Step 2: Leases and compare-and-swap
- [x] Step 3: Distributed lock
- [ ] Step 4: Leader election
- [ ] Step 5: Watch from a revision
- [ ] Step 6: Build your own election
- [ ] Step 7: Quorum and failure
- [ ] Step 8: Connect the dots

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
└── package.json
```

## Resources

- [etcd documentation](https://etcd.io/docs/latest/)
- [In Search of an Understandable Consensus Algorithm (Raft paper)](https://raft.github.io/raft.pdf)
- [The Secret Lives of Data: Raft visualization](https://thesecretlivesofdata.com/raft/)
- [Kubernetes: Coordinated Leader Election](https://kubernetes.io/docs/concepts/cluster-administration/coordinated-leader-election/)
- [KIP-500: Replace ZooKeeper with a Self-Managed Metadata Quorum](https://cwiki.apache.org/confluence/display/KAFKA/KIP-500%3A+Replace+ZooKeeper+with+a+Self-Managed+Metadata+Quorum)
