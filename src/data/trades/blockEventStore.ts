import { useSyncExternalStore } from 'react';
import type { BlockEvent, FeedStatusEvent } from './types';

type Listener = () => void;

type BlockEventStoreSnapshot = {
  events: BlockEvent[];
  feed: FeedStatusEvent | null;
  latest: BlockEvent | null;
};

const MAX_STORE_EVENTS = 180;

class BlockEventStore {
  private events: BlockEvent[] = [];
  private listeners = new Set<Listener>();
  private snapshot: BlockEventStoreSnapshot = {
    events: this.events,
    feed: null, latest: null
  };

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): BlockEventStoreSnapshot => this.snapshot;

  status(feed: FeedStatusEvent) {
    this.snapshot = { ...this.snapshot, feed };
    for (const listener of this.listeners) listener();
  }

  publish(event: BlockEvent) {
    this.events = [...this.events, event];
    if (this.events.length > MAX_STORE_EVENTS) {
      this.events = this.events.slice(this.events.length - MAX_STORE_EVENTS);
    }

    this.snapshot = {
      events: this.events,
      feed: this.snapshot.feed,
      latest: this.events[this.events.length - 1] ?? null
    };

    for (const listener of this.listeners) {
      listener();
    }
  }

  clear() {
    this.events = [];
    this.snapshot = {
      events: this.events,
      feed: null, latest: null
    };
    for (const listener of this.listeners) {
      listener();
    }
  }
}

const store = new BlockEventStore();

export function publishFeedStatus(event: FeedStatusEvent) {
  store.status(event);
}

export function publishBlockEvent(event: BlockEvent) {
  store.publish(event);
}

export function clearBlockEventStore() {
  store.clear();
}

export function useBlockEventStore() {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
