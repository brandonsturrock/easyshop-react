import { randomBytes } from "node:crypto";

export interface SessionRecord {
  userId: string;
  createdAt: number;
}

/**
 * In-memory session store with an LRU cap so long-running demo traffic
 * cannot leak memory. `Map` preserves insertion order, which this class
 * uses as the recency order: `touch()` (called on every successful read)
 * re-inserts the key so it moves to the "most recent" end; `set()` evicts
 * the oldest (first) entry once the cap is exceeded.
 */
export class SessionStore {
  private readonly sessions = new Map<string, SessionRecord>();

  constructor(private readonly maxSize: number) {}

  create(userId: string): string {
    const token = randomBytes(16).toString("hex"); // 32 hex chars
    this.set(token, { userId, createdAt: Date.now() });
    return token;
  }

  get(token: string): SessionRecord | undefined {
    const record = this.sessions.get(token);
    if (record) {
      this.touch(token, record);
    }
    return record;
  }

  delete(token: string): void {
    this.sessions.delete(token);
  }

  get size(): number {
    return this.sessions.size;
  }

  private set(token: string, record: SessionRecord): void {
    if (this.sessions.size >= this.maxSize) {
      const oldestKey = this.sessions.keys().next().value;
      if (oldestKey !== undefined) {
        this.sessions.delete(oldestKey);
      }
    }
    this.sessions.set(token, record);
  }

  private touch(token: string, record: SessionRecord): void {
    this.sessions.delete(token);
    this.sessions.set(token, record);
  }
}
