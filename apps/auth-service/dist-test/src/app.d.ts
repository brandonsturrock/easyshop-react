import { type Express } from "express";
/**
 * Builds a fresh Express app. Latency configs, the LRU session cap, and the
 * demo password are read from process.env at call time (not module load
 * time) so tests can tune them per-suite by setting env vars before calling
 * createApp().
 */
export declare function createApp(): Express;
