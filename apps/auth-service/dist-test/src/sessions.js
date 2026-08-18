"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionStore = void 0;
const node_crypto_1 = require("node:crypto");
/**
 * In-memory session store with an LRU cap so long-running demo traffic
 * cannot leak memory. `Map` preserves insertion order, which this class
 * uses as the recency order: `touch()` (called on every successful read)
 * re-inserts the key so it moves to the "most recent" end; `set()` evicts
 * the oldest (first) entry once the cap is exceeded.
 */
class SessionStore {
    maxSize;
    sessions = new Map();
    constructor(maxSize) {
        this.maxSize = maxSize;
    }
    create(userId) {
        const token = (0, node_crypto_1.randomBytes)(16).toString("hex"); // 32 hex chars
        this.set(token, { userId, createdAt: Date.now() });
        return token;
    }
    get(token) {
        const record = this.sessions.get(token);
        if (record) {
            this.touch(token, record);
        }
        return record;
    }
    delete(token) {
        this.sessions.delete(token);
    }
    get size() {
        return this.sessions.size;
    }
    set(token, record) {
        if (this.sessions.size >= this.maxSize) {
            const oldestKey = this.sessions.keys().next().value;
            if (oldestKey !== undefined) {
                this.sessions.delete(oldestKey);
            }
        }
        this.sessions.set(token, record);
    }
    touch(token, record) {
        this.sessions.delete(token);
        this.sessions.set(token, record);
    }
}
exports.SessionStore = SessionStore;
//# sourceMappingURL=sessions.js.map