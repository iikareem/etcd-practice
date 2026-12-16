// Same counter, but each read-think-write runs inside a distributed lock,
// so only one process at a time can touch the counter.
// Run: node 03-lock/counter-locked.js worker-1

import { Etcd3, EtcdLockFailedError } from 'etcd3';

const id = process.argv[2] ?? 'worker-1';
const INCREMENTS = 5;

const client = new Etcd3({ hosts: 'localhost:2379' });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function incrementWithLock() {
  // Under the hood: compare-and-swap on 'locks/counter' (Create == 0) with a 5s lease.
  // The lock is released (lease revoked) when the function finishes.
  await client.lock('locks/counter').ttl(5).do(async () => {
    const value = Number((await client.get('counter').string()) ?? 0);
    await sleep(50 + Math.random() * 100);
    await client.put('counter').value(String(value + 1));
    console.log(`${id}: read ${value}, wrote ${value + 1}`);
  });
}

for (let i = 0; i < INCREMENTS; i++) {
  // The etcd3 lock does not wait: if someone else holds it, it throws. So we retry.
  while (true) {
    try {
      await incrementWithLock();
      break;
    } catch (err) {
      if (!(err instanceof EtcdLockFailedError)) throw err;
      await sleep(20 + Math.random() * 30); // lock busy, try again shortly
    }
  }
}

client.close();
