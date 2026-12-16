// Tries to become leader with compare-and-swap:
// "set leader = <id>, ONLY IF the key 'leader' does not exist yet".
// The key is attached to a lease, so it disappears if the leader dies.
// Run: node 02-lease/claim.js node-1

import { Etcd3 } from 'etcd3';

const id = process.argv[2] ?? 'node-1';
const TTL_SECONDS = 5;

const client = new Etcd3({ hosts: 'localhost:2379' });
const time = () => new Date().toLocaleTimeString();

const lease = client.lease(TTL_SECONDS);

// One atomic transaction. etcd checks the condition and writes in a single step,
// so two processes can never both see "doesn't exist" and both write.
const result = await client
  .if('leader', 'Create', '==', 0)          // condition: key was never created (doesn't exist)
  .then(lease.put('leader').value(id))      // if true:  write it, tied to our lease
  .else(client.get('leader'))               // if false: read who holds it
  .commit();

if (result.succeeded) {
  console.log(`[${time()}] ${id}: I am the LEADER`);

  lease.on('lost', () => {
    console.error(`[${time()}] ${id}: lost the lease, no longer leader`);
    process.exit(1);
  });

  process.on('SIGINT', async () => {
    console.log(`\n[${time()}] ${id}: stepping down, revoking lease`);
    await lease.revoke();
    client.close();
    process.exit(0);
  });
} else {
  const current = result.responses[0].response_range.kvs[0].value.toString();
  console.log(`[${time()}] ${id}: claim failed, leader is already ${current}`);

  await lease.revoke(); // we don't need our lease, since we didn't win
  client.close();
}
