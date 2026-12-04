import {
  releaseSurfaceFrame,
  type SurfaceFrame,
  type SurfaceRequest,
} from '../../src/catalog/question-surface';
import type { WorkerRequest } from '../../src/catalog/question-worker-protocol';
import type { SurfaceConcurrency } from '../../src/catalog/surface-concurrency';
import { createWorkerTransport } from '../../src/catalog/worker-transport';

const modes: SurfaceConcurrency[] = [Infinity, 1, 2, 4, 8, 'adaptive'];
const workloads = ['steady', 'navigation', 'language', 'resize'] as const;
type Workload = (typeof workloads)[number];
type Counts = { started: number; rendered: number; cancelled: number };

function receive<T>(port: MessagePort) {
  return new Promise<T>((resolve) => {
    port.onmessage = ({ data }: MessageEvent<T>) => resolve(data);
  });
}

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function percentile(values: number[], fraction: number) {
  const sorted = [...values].sort((a, b) => a - b);

  return sorted[Math.ceil(sorted.length * fraction) - 1];
}

async function setup(code: string, bytes: number[], limit: SurfaceConcurrency) {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  const worker = new Worker(url);
  const channel = new MessageChannel();
  const ready = receive<string>(channel.port1);
  const input = Uint8Array.from(bytes).buffer;
  worker.postMessage({ bytes: input, port: channel.port2 }, [input, channel.port2]);
  const initialized = await ready;
  URL.revokeObjectURL(url);
  if (initialized !== 'ready') throw new Error('Synthetic worker initialization failed');

  return {
    worker,
    port: channel.port1,
    transport: createWorkerTransport(() => worker, 30_000, limit),
  };
}

async function snapshot(port: MessagePort) {
  const result = receive<Counts>(port);
  port.postMessage('stats');

  return result;
}

async function runCase(instance: Awaited<ReturnType<typeof setup>>, workload: Workload) {
  const before = await snapshot(instance.port);
  const canvases = Array.from({ length: 5 }, () => document.createElement('canvas'));
  const finalLatencies: number[] = [];
  const pending: Promise<void>[] = [];
  let controller = new AbortController();
  let painted = 0;
  let finalPainted = 0;
  let metadataMs = 0;
  let finalStart = 0;
  const groups = workload === 'steady' ? 1 : 4;
  const start = performance.now();
  for (let group = 0; group < groups; group++) {
    controller.abort();
    controller = new AbortController();
    const { signal } = controller;
    const final = group === groups - 1;
    const released = performance.now();
    if (final) finalStart = released;
    for (let index = 0; index < 5; index++) {
      const presentation: SurfaceRequest = {
        section: index ? 'choice' : 'stem',
        choiceKey: index ? ['a', 'b', 'c', 'd'][index - 1] : undefined,
        order: ['a', 'b', 'c', 'd'],
        width: workload === 'resize' ? 320 + group * 70 : 420,
        dpr: 2,
        fontSize: 16,
        lineHeight: 24,
        fontWeight: '400',
        fontFamily: 'sans-serif',
        color: '#18181b',
        selectable: true,
      };
      const request: WorkerRequest = {
        cert: 'ccaf',
        operation: 'question',
        id: 'synthetic-' + (workload === 'navigation' ? group : 0),
        reveal: false,
        language: workload === 'language' ? (['en', 'vi', 'ja', 'en'] as const)[group] : 'en',
        presentation,
      };
      pending.push(
        instance.transport.request<SurfaceFrame>(request, signal).then(
          (frame) => {
            try {
              if (signal.aborted) return;
              if (
                frame.width !== presentation.width ||
                frame.pixelWidth !== Math.ceil(presentation.width * presentation.dpr) ||
                frame.pixels.length !== frame.pixelWidth * frame.pixelHeight * 4
              )
                throw new Error('Incorrect synthetic frame');
              const canvas = canvases[index];
              canvas.width = frame.pixelWidth;
              canvas.height = frame.pixelHeight;
              const context = canvas.getContext('2d');
              if (!context) throw new Error('Missing canvas context');
              context.putImageData(
                new ImageData(frame.pixels, frame.pixelWidth, frame.pixelHeight),
                0,
                0,
              );
              painted++;
              if (final) {
                finalPainted++;
                finalLatencies.push(performance.now() - released);
              }
            } finally {
              releaseSurfaceFrame(frame);
            }
          },
          (error: unknown) => {
            if (!signal.aborted) throw error;
          },
        ),
      );
    }
    if (!final) await delay(workload === 'navigation' ? 8 : workload === 'language' ? 12 : 16);
  }
  const metaStart = performance.now();
  const metadata = instance.transport.request({ cert: 'ccaf', operation: 'metadata' }).then(() => {
    metadataMs = performance.now() - metaStart;
  });

  await Promise.all(pending);
  const finalMs = performance.now() - finalStart;
  const elapsedMs = performance.now() - start;
  await metadata;
  const after = await snapshot(instance.port);
  for (const canvas of canvases) {
    canvas.width = 0;
    canvas.height = 0;
  }
  const submitted = groups * 5;
  const dispatched = after.started - before.started;
  const rendered = after.rendered - before.rendered;
  if (
    finalPainted !== 5 ||
    dispatched > submitted ||
    rendered > dispatched ||
    rendered < painted ||
    finalLatencies.length !== 5
  )
    throw new Error('Synthetic orchestration invariant failed');

  return {
    submitted,
    dispatched,
    rendered,
    painted,
    droppedBeforeDispatch: submitted - dispatched,
    discardedAfterRender: rendered - painted,
    finalMs,
    elapsedMs,
    metadataMs,
    finalLatencies,
  };
}

async function benchmark(code: string, bytes: number[]) {
  const instances: Awaited<ReturnType<typeof setup>>[] = [];
  try {
    for (const mode of modes) instances.push(await setup(code, bytes, mode));
    for (const instance of instances) await runCase(instance, 'steady');
    const results = [];
    for (const workload of workloads) {
      const cases = modes.map(() => [] as Awaited<ReturnType<typeof runCase>>[]);
      for (let round = 0; round < 4; round++) {
        for (let offset = 0; offset < modes.length; offset++) {
          const index = (round + offset) % modes.length;
          // Keep adaptive policy state from leaking between independent trials.
          if (modes[index] === 'adaptive') await delay(100);
          cases[index].push(await runCase(instances[index], workload));
        }
      }
      for (const [index, runs] of cases.entries()) {
        const latencies = runs.flatMap((run) => run.finalLatencies);
        results.push({
          workload,
          limit: modes[index] === Infinity ? 'unlimited' : modes[index],
          rounds: runs.length,
          finalFrames: latencies.length,
          submitted: runs.reduce((sum, run) => sum + run.submitted, 0),
          dispatched: runs.reduce((sum, run) => sum + run.dispatched, 0),
          rendered: runs.reduce((sum, run) => sum + run.rendered, 0),
          painted: runs.reduce((sum, run) => sum + run.painted, 0),
          droppedBeforeDispatch: runs.reduce((sum, run) => sum + run.droppedBeforeDispatch, 0),
          discardedAfterRender: runs.reduce((sum, run) => sum + run.discardedAfterRender, 0),
          finalMedianMs: percentile(
            runs.map((run) => run.finalMs),
            0.5,
          ),
          surfaceP95Ms: percentile(latencies, 0.95),
          metadataP95Ms: percentile(
            runs.map((run) => run.metadataMs),
            0.95,
          ),
          totalMs: runs.reduce((sum, run) => sum + run.elapsedMs, 0),
        });
      }
    }

    return results;
  } finally {
    for (const { worker, port } of instances) {
      worker.terminate();
      port.close();
    }
  }
}

Object.assign(globalThis, { runOrchestrationBenchmark: benchmark });
