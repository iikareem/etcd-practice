// Leader election with the etcd3 library: election.campaign().
// Same idea as 02-lease/elect.js (lease + CAS + watch + term), packaged in one call,
// plus a queue: each node writes its own key and watches only the node in front of it.
// Run the same file several times: node 05-campaign/elect.js node-1

import { Etcd3 } from 'etcd3';

const id = process.argv[2] ?? 'node-1';
const TTL_SECONDS = 5;

const client = new Etcd3({ hosts: 'localhost:2379' });
const time = () => new Date().toLocaleTimeString();
const log = (msg) => console.log(`[${time()}] ${id}: ${msg}`);

const election = client.election('my-election', TTL_SECONDS);
const campaign = election.campaign(id);

// Our own key in the queue: my-election/<leaseId>. Its create revision is our place in line.
const myKey = await campaign.getCampaignKey();
log(`joined the queue with key ${myKey}`);

campaign.on('elected', async () => {
  // Fencing token: the create revision of our own campaign key.
  const res = await client.get(myKey).exec();
  const fencingToken = res.kvs[0].create_revision;

  log(`I am the LEADER (fencing token ${fencingToken})`);
  setInterval(() => log(`doing leader work with fencing token ${fencingToken}...`), 2000);
});

campaign.on('error', (err) => {
  log(`lost leadership: ${err.message}`);
  process.exit(1);
});

// Ctrl+C: resign, which deletes our key so the next node in line takes over at once.
process.on('SIGINT', async () => {
  log('resigning');
  await campaign.resign();
  client.close();
  process.exit(0);
});
