// Leader election by hand: lease + compare-and-swap + watch.
// Losers watch the 'leader' key and try again the moment it is deleted.
// Run the same file several times: node 02-lease/elect.js node-1

import { Etcd3 } from 'etcd3';

const id = process.argv[2] ?? 'node-1';
const TTL_SECONDS = 5;

const client = new Etcd3({ hosts: 'localhost:2379' });
const time = () => new Date().toLocaleTimeString();
const log = (msg) => console.log(`[${time()}] ${id}: ${msg}`);

const lease = client.lease(TTL_SECONDS);

lease.on('lost', () => {
  log('lost the lease, exiting');
  process.exit(1);
});

async function tryClaim() {
  const result = await client
    .if('leader', 'Create', '==', 0)
    .then(lease.put('leader').value(id))
    .else(client.get('leader'))
    .commit();

  if (result.succeeded) {
    log('I am the LEADER');
  } else {
    const current = result.responses[0].response_range.kvs[0].value.toString();
    log(`waiting, leader is ${current}`);
  }
  return result.succeeded;
}

function doLeaderWork() {
  setInterval(() => log('doing leader work...'), 2000);
}

// 1. Start watching BEFORE claiming, so a delete can't slip through the gap.
const watcher = await client.watch().key('leader').create();

watcher.on('delete', async () => {
  log('leader key deleted, trying to claim');
  if (await tryClaim()) {
    await watcher.cancel();
    doLeaderWork();
  }
});

// 2. Try once at startup.
if (await tryClaim()) {
  await watcher.cancel();
  doLeaderWork();
}

// Ctrl+C: revoke the lease. If we are leader, the key is deleted at once.
process.on('SIGINT', async () => {
  log('shutting down, revoking lease');
  await lease.revoke();
  client.close();
  process.exit(0);
});
