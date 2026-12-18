import 'server-only';

import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error('MONGODB_URI is not defined. Add it to the .env.local file.');
}

const databaseUri: string = MONGODB_URI;

type MongooseCache = {
  connection: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cache: MongooseCache = global.mongooseCache ?? {
  connection: null,
  promise: null,
};

global.mongooseCache = cache;

const TRANSIENT_CONNECTION_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ESERVFAIL',
]);

const TRANSIENT_ERROR_NAMES = new Set([
  'MongooseServerSelectionError',
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
]);

const CONNECT_RETRY_DELAYS_MS = [250, 500];

/** Returns true when an error indicates a transient DNS, network, or MongoDB server-selection failure. */
export function isDatabaseConnectionError(error: unknown): boolean {
  let current: unknown = error;
  const seen = new Set<unknown>();

  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    const record = current as { code?: unknown; name?: unknown; message?: unknown; cause?: unknown };

    if (typeof record.code === 'string' && TRANSIENT_CONNECTION_CODES.has(record.code)) {
      return true;
    }
    if (typeof record.name === 'string' && TRANSIENT_ERROR_NAMES.has(record.name)) {
      return true;
    }
    if (typeof record.message === 'string' && /querySrv\s+E|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|Server selection timed out/i.test(record.message)) {
      return true;
    }

    current = record.cause;
  }

  return false;
}

/** Runs a read operation and returns `fallback` instead of throwing when MongoDB is unreachable. */
export async function withDatabaseFallback<T>(
  operation: () => Promise<T>,
  fallback: T,
  context?: string,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isDatabaseConnectionError(error)) {
      throw error;
    }
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[mongodb] Fallback used${context ? ` for ${context}` : ''}: ${reason}`);
    return fallback;
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.connection) {
    return cache.connection;
  }

  let lastError: unknown;

  for (let attempt = 0; attempt <= CONNECT_RETRY_DELAYS_MS.length; attempt++) {
    if (!cache.promise) {
      cache.promise = mongoose.connect(databaseUri, { serverSelectionTimeoutMS: 5000 });
    }

    try {
      cache.connection = await cache.promise;
      return cache.connection;
    } catch (error) {
      // Allow a future request (or the next retry attempt) to retry the connection.
      cache.promise = null;
      lastError = error;

      if (!isDatabaseConnectionError(error) || attempt === CONNECT_RETRY_DELAYS_MS.length) {
        throw error;
      }

      await delay(CONNECT_RETRY_DELAYS_MS[attempt]);
    }
  }

  throw lastError;
}

export default connectDB;
