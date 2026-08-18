"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LruMap = void 0;
/**
 * A tiny insertion-order-based LRU map. Backed by `Map`, whose keys iterate
 * in insertion order — `get`/`set` re-insert a key to mark it most-recently
 * used, so the first key in iteration order is always the oldest (eviction
 * candidate). Used to cap session-keyed state so long-running demo traffic
 * cannot leak memory.
 */
class LruMap {
    maxSize;
    map = new Map();
    constructor(maxSize) {
        this.maxSize = maxSize;
    }
    get size() {
        return this.map.size;
    }
    has(key) {
        return this.map.has(key);
    }
    get(key) {
        const value = this.map.get(key);
        if (value === undefined)
            return undefined;
        // Refresh recency.
        this.map.delete(key);
        this.map.set(key, value);
        return value;
    }
    set(key, value) {
        if (this.map.has(key)) {
            this.map.delete(key);
        }
        else if (this.map.size >= this.maxSize) {
            const oldestKey = this.map.keys().next().value;
            if (oldestKey !== undefined) {
                this.map.delete(oldestKey);
            }
        }
        this.map.set(key, value);
    }
    delete(key) {
        this.map.delete(key);
    }
}
exports.LruMap = LruMap;
//# sourceMappingURL=lruMap.js.map