import { type Express } from "express";
import { type AppConfig } from "./config.js";
/**
 * Builds the Express app. `config` defaults to env-derived values
 * (`loadConfig()`); tests pass an explicit config pointing at local stub
 * servers instead.
 */
export declare function createApp(config?: AppConfig): Express;
