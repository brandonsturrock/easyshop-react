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
export declare class SessionStore {
    private readonly maxSize;
    private readonly sessions;
    constructor(maxSize: number);
    create(userId: string): string;
    get(token: string): SessionRecord | undefined;
    delete(token: string): void;
    get size(): number;
    private set;
    private touch;
}
