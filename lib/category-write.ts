import 'server-only';

// Serialize category removal and new references within the application process.
const pending = new Map<string, Promise<void>>();

export async function withCategoryWrite<T>(id: string, write: () => Promise<T>) {
  const key = id.toLowerCase();
  const previous = pending.get(key);
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  pending.set(key, promise);
  await previous;
  try {
    return await write();
  } finally {
    if (pending.get(key) === promise) pending.delete(key);
    release();
  }
}
