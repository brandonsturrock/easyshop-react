"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const latency_js_1 = require("../src/latency.js");
(0, node_test_1.default)("normalDelay produces a truncated-normal distribution", () => {
    const mean = 100;
    const stdDev = 30;
    const min = 40;
    const max = 220;
    const samples = 10_000;
    const values = [];
    for (let i = 0; i < samples; i++) {
        values.push((0, latency_js_1.normalDelay)(mean, stdDev, min, max));
    }
    // Every sample must respect the clamp bounds.
    for (const v of values) {
        strict_1.default.ok(v >= min && v <= max, `sample ${v} out of bounds [${min}, ${max}]`);
    }
    const sampleMean = values.reduce((a, b) => a + b, 0) / values.length;
    strict_1.default.ok(Math.abs(sampleMean - mean) <= 5, `sample mean ${sampleMean} not within ${mean} +/- 5`);
    // ~68% of samples should fall within one stddev of the mean (allowing
    // some slack since the distribution is truncated at [min, max]).
    const withinOneStdDev = values.filter((v) => v >= mean - stdDev && v <= mean + stdDev).length;
    const fraction = withinOneStdDev / values.length;
    strict_1.default.ok(fraction > 0.6 && fraction < 0.76, `fraction within one stddev ${fraction} not close to ~0.68`);
});
(0, node_test_1.default)("normalDelay always clamps to [min, max] even at distribution extremes", () => {
    for (let i = 0; i < 1000; i++) {
        const v = (0, latency_js_1.normalDelay)(0, 1000, -50, 50);
        strict_1.default.ok(v >= -50 && v <= 50);
    }
});
//# sourceMappingURL=latency.test.js.map