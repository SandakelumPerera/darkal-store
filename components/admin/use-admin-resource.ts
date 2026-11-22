'use client';

import { useEffect, useState } from 'react';

type Result<T> = { data: T; revision: number; error?: never } | { error: unknown; data?: never; revision?: never };

export function useAdminResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<Result<T> | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult((current) => ({ data, revision: (current?.revision ?? 0) + 1 }));
      },
      (error: unknown) => { if (!controller.signal.aborted) setResult({ error }); },
    );
    return () => controller.abort();
  }, [load, attempt]);

  function retry() {
    setResult(null);
    setAttempt((current) => current + 1);
  }

  function updateData(update: (data: T) => T) {
    setResult((current) => current?.revision !== undefined
      ? { data: update(current.data), revision: current.revision }
      : current);
  }

  return { result, retry, updateData };
}
