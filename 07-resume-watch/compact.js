// Compacts etcd's history: every revision before the current one is deleted.
// etcd does this automatically in production to save space; here we trigger it by hand
// so a watcher that was offline gets "required revision has been compacted".
// Run: node 07-resume-watch/compact.js

import { Etcd3 } from 'etcd3';

const client = new Etcd3({ hosts: 'localhost:2379' });

const { header } = await client.get('any-key').exec(); // any read returns the current revision
await client.kv.compact({ revision: header.revision });

console.log(`Compacted history up to revision ${header.revision}.`);
client.close();
