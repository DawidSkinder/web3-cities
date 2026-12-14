export function fakeBrowser(start = 1_800_000_000_000) {
  let now = start, id = 0;
  const timers = new Map();
  const window = new EventTarget();
  Object.assign(window, {
    location: { search: '', hostname: 'localhost', origin: 'http://localhost' },
    setTimeout(fn, delay) {
      timers.set(++id, { fn, at: now + delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    setInterval(fn, delay) {
      const current = ++id;
      function repeat() {
        timers.set(current, { fn: repeat, at: now + delay });
        fn();
      }
      timers.set(current, { fn: repeat, at: now + delay });
      return current;
    },
    clearInterval(id) { timers.delete(id); }
  });
  const flush = () => new Promise(resolve => setImmediate(resolve));
  async function advance(ms) {
    const target = now + ms;
    await flush();
    while (true) {
      const next = [...timers].filter(([, t]) => t.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      now = next[1].at; timers.delete(next[0]); next[1].fn();
      await flush();
    }
    now = target;
  }
  class Clock extends Date { static now() { return now; } }
  return { window, document: new EventTarget(), Date: Clock, URL, URLSearchParams, AbortController,
    TextEncoder, crypto: globalThis.crypto, timers, advance, flush, console: { ...console, info() {} } };
}
