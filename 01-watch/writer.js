// Puts, reads and deletes keys under "config/", one second apart,
// so you can follow each change in the watcher.
// Run: node 01-watch/writer.js

import { Etcd3 } from 'etcd3';

const client = new Etcd3({ hosts: 'localhost:2379' });
const pause = () => new Promise((resolve) => setTimeout(resolve, 1000));

console.log('put config/db/host = localhost');
await client.put('config/db/host').value('localhost');
await pause();

console.log('put config/db/port = 5432');
await client.put('config/db/port').value('5432');
await pause();

console.log('put config/db/port = 6543  (update)');
await client.put('config/db/port').value('6543');
await pause();

const port = await client.get('config/db/port').string();
console.log(`get config/db/port -> ${port}`);
await pause();

const all = await client.getAll().prefix('config/').strings();
console.log('get all under config/ ->', all);
await pause();

console.log('delete config/db/port');
await client.delete().key('config/db/port');

client.close();
