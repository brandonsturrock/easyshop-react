/**
 * A tiny insertion-order-based LRU map. Backed by `Map`, whose keys iterate
 * in insertion order — `get`/`set` re-insert a key to mark it most-recently
 * used, so the first key in iteration order is always the oldest (eviction
 * candidate). Used to cap session-keyed order state so long-running demo
 * traffic cannot leak memory.
 */
export declare class LruMap<K, V> {
    private readonly maxSize;
    private readonly map;
    constructor(maxSize: number);
    get size(): number;
    has(key: K): boolean;
    get(key: K): V | undefined;
    set(key: K, value: V): void;
    delete(key: K): void;
}
