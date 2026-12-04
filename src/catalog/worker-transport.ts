import { isSurfaceFrame, isSurfaceRequest, releaseSurfaceFrame } from './question-surface';
import {
  wire,
  type WorkerRequest,
  type WorkerResponse,
  type WorkerValue,
} from './question-worker-protocol';

import { createSurfaceConcurrency, type SurfaceConcurrency } from './surface-concurrency';

const REQUEST_TIMEOUT = 30_000;
const MAX_SURFACE_REQUESTS = 2;

type PendingRequest = {
  resolve: (value: WorkerValue) => void;
  reject: (error: unknown) => void;
  cleanup: () => void;
};

export function createWorkerTransport(
  createWorker: () => Worker,
  timeout = REQUEST_TIMEOUT,
  maxSurfaceRequests: SurfaceConcurrency = MAX_SURFACE_REQUESTS,
) {
  let worker: Worker | undefined;
  let sequence = 0;
  const pending = new Map<number, PendingRequest>();
  const queued = new Map<number, () => void>();
  const rendering = new Set<number>();
  const cancellationTimers = new Map<number, ReturnType<typeof setTimeout>>();
  const concurrency = createSurfaceConcurrency(maxSurfaceRequests);
  let scheduled = false;

  function scheduleSurfaces() {
    if (scheduled || !queued.size || rendering.size >= concurrency.limit()) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      for (const [id, send] of queued) {
        if (rendering.size >= concurrency.limit()) break;
        queued.delete(id);
        rendering.add(id);
        send();
      }
    });
  }

  function settle(requestId: number, result: WorkerResponse) {
    const wasRendering = rendering.delete(requestId);
    const timer = cancellationTimers.get(requestId);
    clearTimeout(timer);
    cancellationTimers.delete(requestId);
    const entry = pending.get(requestId);
    if (wasRendering && entry && 'value' in result && isSurfaceFrame(result.value))
      concurrency.completed();
    scheduleSurfaces();
    if (!entry) {
      if ('value' in result && isSurfaceFrame(result.value)) releaseSurfaceFrame(result.value);
      return;
    }
    pending.delete(requestId);
    entry.cleanup();
    if ('error' in result) entry.reject(new Error(result.error));
    else entry.resolve(result.value);
  }

  function reset(instance: Worker, error: Error) {
    if (worker !== instance) return;
    worker = undefined;
    instance.terminate();
    for (const entry of pending.values()) {
      entry.cleanup();
      entry.reject(error);
    }
    pending.clear();
    queued.clear();
    rendering.clear();
    for (const timer of cancellationTimers.values()) clearTimeout(timer);
    cancellationTimers.clear();
    concurrency.reset();
  }

  function getWorker() {
    if (worker) return worker;
    const instance = createWorker();
    instance.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if (worker !== instance) {
        if (data && 'value' in data && isSurfaceFrame(data.value)) releaseSurfaceFrame(data.value);
        return;
      }
      if (!data || !Number.isSafeInteger(data.requestId)) {
        reset(instance, new Error('Invalid question worker response'));
        return;
      }
      settle(data.requestId, data);
    };
    instance.onerror = () => reset(instance, new Error('Question worker failed'));
    instance.onmessageerror = () => reset(instance, new Error('Invalid question worker response'));
    worker = instance;

    return instance;
  }

  async function request<T extends WorkerValue>(
    message: WorkerRequest,
    signal?: AbortSignal,
  ): Promise<T> {
    signal?.throwIfAborted();
    const instance = getWorker();
    const requestId = ++sequence;
    const surface = message.operation === 'question' && isSurfaceRequest(message.presentation);

    const result = await new Promise<WorkerValue>((resolve, reject) => {
      function cancel() {
        const entry = pending.get(requestId);
        if (!entry) return;
        pending.delete(requestId);
        entry.cleanup();
        reject(signal?.reason ?? new DOMException('Request cancelled', 'AbortError'));
        if (surface) concurrency.cancelled();
        if (queued.delete(requestId)) return;
        if (surface && !rendering.has(requestId)) return;
        if (surface) {
          // The caller's timeout has been cleared, but the dispatch slot still
          // belongs to this request until a response or cancellation acknowledgement.
          cancellationTimers.set(
            requestId,
            setTimeout(
              () => reset(instance, new Error('Question worker cancellation timed out')),
              timeout,
            ),
          );
        }
        try {
          instance.postMessage(wire.encode({ cancel: requestId }));
        } catch {
          reset(instance, new Error('Question worker failed'));
        }
      }

      const timer = setTimeout(
        () => reset(instance, new Error('Question worker request timed out')),
        timeout,
      );
      pending.set(requestId, {
        resolve,
        reject,
        cleanup: () => {
          clearTimeout(timer);
          signal?.removeEventListener('abort', cancel);
        },
      });
      signal?.addEventListener('abort', cancel, { once: true });
      if (signal?.aborted) {
        cancel();
        return;
      }

      const send = () => {
        try {
          instance.postMessage(wire.encode({ ...message, requestId }));
        } catch {
          reset(instance, new Error('Question worker failed'));
        }
      };

      if (surface && maxSurfaceRequests !== Infinity) {
        queued.set(requestId, send);
        scheduleSurfaces();
      } else {
        if (surface) rendering.add(requestId);
        send();
      }
    });

    return result as T;
  }

  return { request };
}
