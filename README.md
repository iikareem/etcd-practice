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
| 1 | **Run etcd locally:** `put`, `get`, `watch` with `etcdctl` | etcd is a key-value store that notifies on change |
| 2 | **Leases and compare-and-swap:** TTL keys and conditional writes | Understand the building blocks of locks and elections |
| 3 | **Distributed lock:** multiple processes, one critical section | Mutual exclusion across processes |
| 4 | **Leader election:** same script, multiple processes | Failover behavior and the TTL tradeoff |
| 5 | **Config watcher:** a Node.js app reacting to key changes | How real applications consume etcd |
| 6 | **Build your own election:** using only leases and transactions | How the abstractions work internally |
| 7 | **Quorum and failure:** 3-node cluster, kill 1, then 2 | Why writes stop without a majority |
| 8 | **Connect the dots:** Kubernetes leases, Kafka KRaft | Recognize the same patterns in production systems |

## Progress

- [ ] Step 1: Run etcd locally
- [ ] Step 2: Leases and compare-and-swap
- [ ] Step 3: Distributed lock
- [ ] Step 4: Leader election
- [ ] Step 5: Config watcher
- [ ] Step 6: Build your own election
- [ ] Step 7: Quorum and failure
- [ ] Step 8: Connect the dots

## Prerequisites

- macOS or Linux
- [etcd](https://etcd.io/docs/latest/install/) (`brew install etcd` installs both `etcd` and `etcdctl`)
- [Node.js](https://nodejs.org) 18+
- [`etcd3`](https://www.npmjs.com/package/etcd3), the Node.js client library

## Getting Started

Start a single etcd node:

```bash
etcd
```

Check that it is running:

```bash
etcdctl endpoint health
```

## Resources

- [etcd documentation](https://etcd.io/docs/latest/)
- [In Search of an Understandable Consensus Algorithm (Raft paper)](https://raft.github.io/raft.pdf)
- [The Secret Lives of Data: Raft visualization](https://thesecretlivesofdata.com/raft/)
- [Kubernetes: Coordinated Leader Election](https://kubernetes.io/docs/concepts/cluster-administration/coordinated-leader-election/)
- [KIP-500: Replace ZooKeeper with a Self-Managed Metadata Quorum](https://cwiki.apache.org/confluence/display/KAFKA/KIP-500%3A+Replace+ZooKeeper+with+a+Self-Managed+Metadata+Quorum)
