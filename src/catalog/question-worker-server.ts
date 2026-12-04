import { isSurfaceFrame, releaseSurfaceFrame } from './question-surface';
import {
  wire,
  type WireMessage,
  type WorkerRequest,
  type WorkerResponse,
  type WorkerValue,
} from './question-worker-protocol';

type WorkerScope = {
  onmessage: (event: MessageEvent<WireMessage>) => void;
  postMessage: (response: WorkerResponse, transfer?: Transferable[]) => void;
};

export function serveWorkerRequests(
  scope: WorkerScope,
  handle: (request: WorkerRequest, signal: AbortSignal) => Promise<WorkerValue>,
) {
  const operations = new Map<number, AbortController>();

  scope.onmessage = ({ data: encoded }) => {
    let data;
    try {
      data = wire.decode(encoded);
    } catch {
      return;
    }
    if ('cancel' in data) {
      const controller = operations.get(data.cancel);
      if (controller) {
        controller.abort();
        // Acknowledge cancellation so the transport can dispatch the next surface.
        // An aborted operation will not publish its eventual result.
        scope.postMessage({ requestId: data.cancel, error: 'bank.readError' });
      }
      return;
    }
    const controller = new AbortController();
    operations.set(data.requestId, controller);
    void handle(data, controller.signal)
      .then(
        (value) => {
          if (controller.signal.aborted) {
            if (isSurfaceFrame(value)) releaseSurfaceFrame(value);
            return;
          }
          if (isSurfaceFrame(value))
            scope.postMessage({ requestId: data.requestId, value }, [value.pixels.buffer]);
          else scope.postMessage({ requestId: data.requestId, value });
        },
        () => {
          if (!controller.signal.aborted)
            scope.postMessage({ requestId: data.requestId, error: 'bank.readError' });
        },
      )
      .finally(() => operations.delete(data.requestId));
  };
}
