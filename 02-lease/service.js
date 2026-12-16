// A service that registers itself in etcd with a 5-second lease.
// The key stays alive only while this process keeps renewing the lease.
// Run: node 02-lease/service.js node-1

import { Etcd3 } from 'etcd3';

const id = process.argv[2] ?? 'node-1';
const TTL_SECONDS = 5;

const client = new Etcd3({ hosts: 'localhost:2379' });
const time = () => new Date().toLocaleTimeString();

// Create a lease. etcd3 renews it automatically in the background (keepalive).
const lease = client.lease(TTL_SECONDS);

// Attach the key to the lease: when the lease ends, etcd deletes the key.
await lease.put(`services/${id}`).value(`alive since ${time()}`);
console.log(`[${time()}] ${id} registered with a ${TTL_SECONDS}s lease (id ${await lease.grant()})`);

lease.on('keepaliveSucceeded', () => {
  console.log(`[${time()}] ${id} renewed lease`);
});

lease.on('lost', (err) => {
  console.error(`[${time()}] ${id} LOST its lease: ${err.message}`);
  process.exit(1);
});

// Ctrl+C: revoke the lease, so etcd deletes the key immediately.
process.on('SIGINT', async () => {
  console.log(`\n[${time()}] ${id} shutting down, revoking lease`);
  await lease.revoke();
  client.close();
  process.exit(0);
});
