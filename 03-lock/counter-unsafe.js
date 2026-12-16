// Increments a shared counter in etcd WITHOUT a lock: read, think, write.
// Run several copies at once and some increments get lost.
// Run: node 03-lock/counter-unsafe.js worker-1

import { Etcd3 } from 'etcd3';

const id = process.argv[2] ?? 'worker-1';
const INCREMENTS = 5;

const client = new Etcd3({ hosts: 'localhost:2379' });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (let i = 0; i < INCREMENTS; i++) {
  const value = Number((await client.get('counter').string()) ?? 0); // 1. read
  await sleep(50 + Math.random() * 100);                              // 2. "work"
  await client.put('counter').value(String(value + 1));               // 3. write
  console.log(`${id}: read ${value}, wrote ${value + 1}`);
}

client.close();
