// A distributed lock built by hand: lease + compare-and-swap + watch.
// Unlike the etcd3 library lock, it does not retry in a loop when busy.
// It watches the lock key and tries again only when the key is deleted.

const TTL_SECONDS = 5;

export async function acquire(client, key, owner) {
  // 1. A lease, so the lock is freed automatically if this process crashes.
  const lease = client.lease(TTL_SECONDS);
  await lease.grant();

  while (true) {
    // 2. Start watching BEFORE trying, so a release can't slip through the gap.
    const watcher = await client.watch().key(key).create();
    const released = new Promise((resolve) => watcher.once('delete', resolve));

    // 3. Compare-and-swap: take the lock only if nobody holds it.
    const result = await client
      .if(key, 'Create', '==', 0)
      .then(lease.put(key).value(owner))
      .commit();

    if (result.succeeded) {
      await watcher.cancel();
      // 4. Release = revoke the lease, which deletes the key and wakes the next waiter.
      return { release: () => lease.revoke() };
    }

    // 5. Busy: sleep until the holder releases (or its lease expires), then try again.
    await released;
    await watcher.cancel();
  }
}
