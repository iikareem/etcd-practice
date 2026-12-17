// A watcher that never misses a change, even across restarts.
// It saves the last revision it has seen, and on restart asks etcd for everything after it.
// If that history was compacted (too old), it reloads everything (LIST) and watches from there.
// Run: node 07-resume-watch/watcher.js

import fs from 'node:fs';
import { Etcd3 } from 'etcd3';

const PREFIX = 'config/';
const STATE_FILE = new URL('./last-revision.txt', import.meta.url);

const client = new Etcd3({ hosts: 'localhost:2379' });

function loadLastRevision() {
  try {
    return Number(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return null; // first run: nothing saved yet
  }
}

function saveLastRevision(revision) {
  fs.writeFileSync(STATE_FILE, String(revision));
}

// Is the history after this revision still there, or was it compacted (deleted)?
async function isCompacted(revision) {
  try {
    await client.get(PREFIX).revision(revision + 1).exec();
    return false;
  } catch (err) {
    if (err.message.includes('compacted')) return true;
    throw err;
  }
}

// LIST: load the current state, and remember the revision it was read at.
async function list() {
  const res = await client.getAll().prefix(PREFIX).exec();
  console.log(`LIST at revision ${res.header.revision}:`);
  for (const kv of res.kvs) console.log(`  ${kv.key.toString()} = ${kv.value.toString()}`);
  if (res.kvs.length === 0) console.log('  (empty)');
  return Number(res.header.revision);
}

// WATCH from a revision: etcd first replays everything after it, then sends live changes.
async function watchFrom(revision) {
  console.log(`\nWATCH from revision ${revision + 1}...\n`);

  const watcher = await client.watch().prefix(PREFIX).startRevision(String(revision + 1)).create();

  watcher.on('put', (kv) => {
    console.log(`rev ${kv.mod_revision}  PUT     ${kv.key.toString()} = ${kv.value.toString()}`);
    saveLastRevision(kv.mod_revision);
  });

  watcher.on('delete', (kv) => {
    console.log(`rev ${kv.mod_revision}  DELETE  ${kv.key.toString()}`);
    saveLastRevision(kv.mod_revision);
  });

  watcher.on('error', (err) => {
    console.error('Watch error:', err.message);
  });

  process.on('SIGINT', async () => {
    await watcher.cancel();
    client.close();
    process.exit(0);
  });
}

const last = loadLastRevision();

if (last === null) {
  console.log('No saved revision: first run.');
  const current = await list();
  saveLastRevision(current);
  await watchFrom(current);
} else if (await isCompacted(last)) {
  console.log(`Saved revision ${last} is too old: that history was compacted.`);
  console.log('Reloading everything (LIST) and watching from there.\n');
  const current = await list();
  saveLastRevision(current);
  await watchFrom(current);
} else {
  console.log(`Resuming from saved revision ${last}.`);
  await watchFrom(last);
}
