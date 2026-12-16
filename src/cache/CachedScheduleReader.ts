import type { IScheduleReader, SchedulePage, ScheduleQuery } from "../domain/schedule";

interface CacheEntry {
  page: SchedulePage;
  freshUntil: number;
  staleUntil: number;
}

export interface CacheOptions {
  freshMs: number;
  staleMs: number;
  retryMs: number;
  maxEntries: number;
}

// Keeps pages in memory, and falls back to an old copy when the inner reader fails.
export class CachedScheduleReader implements IScheduleReader {
  // Ordered from least to most recently used.
  private readonly entries = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Promise<SchedulePage>>();

  constructor(
    private readonly inner: IScheduleReader,
    // Queries that mean the same thing must give the same key.
    private readonly keyOf: (query: ScheduleQuery) => string,
    private readonly options: CacheOptions,
    private readonly now: () => number = Date.now,
  ) {}

  async getPage(query: ScheduleQuery): Promise<SchedulePage> {
    const key = this.keyOf(query);
    const entry = this.entries.get(key);
    if (entry && this.now() < entry.freshUntil) {
      this.store(key, entry);
      return entry.page;
    }

    // Simultaneous requests for the same page share one fetch.
    let pending = this.inFlight.get(key);
    if (!pending) {
      pending = this.refresh(key, query, entry).finally(() => this.inFlight.delete(key));
      this.inFlight.set(key, pending);
    }
    return pending;
  }

  private async refresh(key: string, query: ScheduleQuery, old?: CacheEntry): Promise<SchedulePage> {
    try {
      const page = await this.inner.getPage(query);
      const now = this.now();
      this.store(key, { page, freshUntil: now + this.options.freshMs, staleUntil: now + this.options.staleMs });
      return page;
    } catch (error) {
      const now = this.now();
      if (!old || now >= old.staleUntil) throw error;

      console.warn(`Serving an old copy of ${key}:`, error);
      this.store(key, { ...old, freshUntil: Math.min(now + this.options.retryMs, old.staleUntil) });
      return old.page;
    }
  }

  // Re-inserting moves the entry to the most recently used end.
  private store(key: string, entry: CacheEntry): void {
    this.entries.delete(key);
    this.entries.set(key, entry);
    if (this.entries.size > this.options.maxEntries) {
      this.entries.delete(this.entries.keys().next().value!);
    }
  }
}
