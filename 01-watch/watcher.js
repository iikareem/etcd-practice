// Watches every key under "config/" and prints each change the moment it happens.
// Run: node 01-watch/watcher.js

import { Etcd3 } from 'etcd3';

const client = new Etcd3({ hosts: 'localhost:2379' });

const watcher = await client.watch().prefix('config/').create();

console.log('Watching keys under "config/"... (Ctrl+C to stop)\n');

watcher.on('put', (event) => {
  console.log(`PUT     ${event.key.toString()} = ${event.value.toString()}`);
});

watcher.on('delete', (event) => {
  console.log(`DELETE  ${event.key.toString()}`);
});

watcher.on('error', (err) => {
  console.error('Watch error:', err.message);
});

process.on('SIGINT', async () => {
  await watcher.cancel();
  client.close();
  process.exit(0);
});
