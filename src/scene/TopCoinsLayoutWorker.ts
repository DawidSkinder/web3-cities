import type { TopCoinsLayoutNode, TopCoinsLayoutResult } from './topCoinsLayout';

type PendingLayout = {
  resolve: (result: TopCoinsLayoutResult) => void;
  reject: (error: Error) => void;
  timer: number;
};

/** Deduplicate overlapping React effects and keep the unchanged solver off the render thread. */
export class TopCoinsLayoutWorker {
  private worker: Worker | null = null;
  private serial = 0;
  private lastKey = '';
  private lastResult: Promise<TopCoinsLayoutResult> | null = null;
  private pending = new Map<number, PendingLayout>();

  solve = (nodes: TopCoinsLayoutNode[], hasExisting: boolean) => {
    const key = JSON.stringify([nodes, hasExisting]);
    if (this.lastKey === key && this.lastResult) return this.lastResult;
    if (!this.worker) {
      const worker = new Worker(new URL('./topCoinsLayout.worker.ts', import.meta.url), { type: 'module' });
      this.worker = worker;
      worker.onmessage = (event: MessageEvent<{ id: number; result: TopCoinsLayoutResult }>) => {
        const request = this.pending.get(event.data.id);
        if (!request) return;
        window.clearTimeout(request.timer);
        this.pending.delete(event.data.id);
        request.resolve(event.data.result);
      };
      worker.onerror = worker.onmessageerror = () => {
        if (this.worker === worker) this.stop(new Error('Market layout worker failed'));
      };
    }
    const id = ++this.serial;
    this.lastKey = key;
    this.lastResult = new Promise<TopCoinsLayoutResult>((resolve, reject) => {
      const timer = window.setTimeout(() => this.stop(new Error('Market layout timed out')), 15_000);
      this.pending.set(id, { resolve, reject, timer });
    });
    const result = this.lastResult;
    try {
      this.worker.postMessage({ id, nodes, hasExisting });
    } catch (error) {
      this.stop(error instanceof Error ? error : new Error('Market layout unavailable'));
    }
    return result;
  };

  stop(error: Error = new DOMException('City unmounted', 'AbortError')) {
    this.worker?.terminate();
    this.worker = null;
    for (const request of this.pending.values()) {
      window.clearTimeout(request.timer);
      request.reject(error);
    }
    this.pending.clear();
    this.lastKey = '';
    this.lastResult = null;
  }
}
