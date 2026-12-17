// Shows the election queue: every node's key, ordered by create revision.
// The oldest key (smallest create revision) is the leader.
// Run: node 05-campaign/queue.js

import { Etcd3 } from 'etcd3';

const client = new Etcd3({ hosts: 'localhost:2379' });

async function printQueue() {
  const res = await client.getAll().prefix('election/my-election/').sort('Create', 'Ascend').exec();

  console.log(`\n[${new Date().toLocaleTimeString()}] queue:`);
  if (res.kvs.length === 0) console.log('  (empty)');
  res.kvs.forEach((kv, i) => {
    const role = i === 0 ? 'LEADER ' : `waiting #${i}, watches the one above`;
    console.log(`  rev ${kv.create_revision}  ${kv.value.toString()}  ${role}`);
  });
}

await printQueue();

// Reprint the queue whenever someone joins or leaves.
const watcher = await client.watch().prefix('election/my-election/').create();
watcher.on('put', printQueue);
watcher.on('delete', printQueue);

process.on('SIGINT', async () => {
  await watcher.cancel();
  client.close();
  process.exit(0);
});
