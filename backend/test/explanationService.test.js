import assert from "node:assert/strict";
import test from "node:test";

import { generateExplanation } from "../src/services/explanationService.js";

const explain = (scores) => generateExplanation({
    project: { name: "Shop", scale: "Startup", daily_users: 500 },
    scores: { technology_count: 3, necessary_complexity: 12, maximum_complexity: 45, ...scores },
    evaluation: "Result text.",
    recommendations: ["Select technologies."]
});

test("a tool problem is not described as a weight problem", () => {
    const text = explain({ stack_score: 20, total_score: 10, complexity_direction: "overengineering" });

    assert.match(text, /choice of tools/);
    assert.doesNotMatch(text, /above the fitting range/);
});

test("weight outside the range is described as such", () => {
    assert.match(explain({ stack_score: 50, total_score: 5, complexity_direction: "overengineering" }), /above the fitting range/);
    assert.match(explain({ stack_score: 11, total_score: 1, complexity_direction: "underengineering" }), /1 point below/);
    assert.match(explain({ stack_score: 20, total_score: 0, complexity_direction: "balanced" }), /inside the fitting range/);
});

test("an empty stack asks for technologies", () => {
    assert.match(explain({ technology_count: 0 }), /Select technologies\.$/);
});
