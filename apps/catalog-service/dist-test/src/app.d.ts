import { type Express } from "express";
/**
 * Builds a fresh Express app. Latency configs and failure rates are read
 * from process.env at call time (not module load time) so tests can tune
 * them per-suite by setting env vars before calling createApp().
 */
export declare function createApp(): Express;
