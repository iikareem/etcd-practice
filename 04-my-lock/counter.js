// The step 3 counter, but protected by our hand-built lock instead of the library's.
// Run 5 at once and the result should be 25.
// Run: node 04-my-lock/counter.js worker-1

import { Etcd3 } from 'etcd3';
import { acquire } from './my-lock.js';

const id = process.argv[2] ?? 'worker-1';
const INCREMENTS = 5;

const client = new Etcd3({ hosts: 'localhost:2379' });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (let i = 0; i < INCREMENTS; i++) {
  const lock = await acquire(client, 'locks/counter', id);
  try {
    const value = Number((await client.get('counter').string()) ?? 0);
    await sleep(50 + Math.random() * 100);
    await client.put('counter').value(String(value + 1));
    console.log(`${id}: read ${value}, wrote ${value + 1}`);
  } finally {
    await lock.release();
  }
}

client.close();
