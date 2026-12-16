// Shows which services are alive, and prints when one joins or disappears.
// Run: node 02-lease/monitor.js

import { Etcd3 } from 'etcd3';

const client = new Etcd3({ hosts: 'localhost:2379' });
const time = () => new Date().toLocaleTimeString();

// Services that were already running before the monitor started.
const existing = await client.getAll().prefix('services/').keys();
console.log(`[${time()}] Alive now: ${existing.length ? existing.join(', ') : '(none)'}\n`);

const watcher = await client.watch().prefix('services/').create();

watcher.on('put', (event) => {
  console.log(`[${time()}] UP    ${event.key.toString()}`);
});

watcher.on('delete', (event) => {
  console.log(`[${time()}] DOWN  ${event.key.toString()}`);
});

process.on('SIGINT', async () => {
  await watcher.cancel();
  client.close();
  process.exit(0);
});
