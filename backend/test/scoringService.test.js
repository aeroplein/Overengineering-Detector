import assert from "node:assert/strict";
import test from "node:test";

import {
    calculateScores,
    generateBadge,
    generateEvaluation,
    generateFlags,
    generateRadar,
    generateRecommendations,
    generateRiskLevel,
    generateSuggestions
} from "../src/services/scoringService.js";

const catalog = {
    React: ["Frontend", 6],
    "Next.js": ["Frontend", 7],
    Vue: ["Frontend", 5],
    Angular: ["Frontend", 7],
    TypeScript: ["Frontend", 6],
    JavaScript: ["Frontend", 4],
    Express: ["Backend", 5],
    "Spring Boot": ["Backend", 8],
    Java: ["Language", 6],
    PostgreSQL: ["Database", 4],
    SQLite: ["Database", 2],
    Redis: ["Cache", 6],
    Docker: ["DevOps", 6],
    Kubernetes: ["DevOps", 10],
    AWS: ["Cloud", 9],
    GCP: ["Cloud", 8]
};

const stack = (...names) => names.map((name) => ({
    name,
    category: catalog[name][0],
    complexity_weight: catalog[name][1],
    alternatives: `something simpler than ${name}`
}));

const analyze = (scale, daily_users, technologies) => {
    const project = { name: "Test", scale, daily_users };
    const scores = calculateScores(project, technologies);
    const flags = generateFlags(project, technologies);

    return {
        scores,
        flags,
        flagNames: flags.map((flag) => flag.flag_name),
        evaluation: generateEvaluation(scores),
        badge: generateBadge(scores).label,
        risk: generateRiskLevel(scores),
        recommendations: generateRecommendations(flags, scores),
        suggestions: generateSuggestions(technologies, scores)
    };
};

test("a small personal stack is reasonable", () => {
    const result = analyze("Personal", 20, stack("JavaScript", "SQLite"));

    assert.equal(result.scores.total_score, 0);
    assert.equal(result.scores.complexity_direction, "balanced");
    assert.equal(result.evaluation, "Reasonable stack.");
    assert.equal(result.badge, "Balanced");
    assert.equal(result.risk, "Low");
    assert.deepEqual(result.flags, []);
});

test("Kubernetes on a tiny personal project is highly overengineered", () => {
    const result = analyze("Personal", 20, stack("React", "Kubernetes"));

    assert.equal(result.scores.penalty_score, 20);
    assert.equal(result.evaluation, "Highly overengineered.");
    assert.equal(result.badge, "Overengineered");
    assert.equal(result.risk, "High");
    assert.deepEqual(result.flagNames, ["MICROSERVICE_DELUSION", "CLOUD_OVERKILL", "PREMATURE_OPTIMIZATION"]);
});

test("a large stack is fine for a busy enterprise project", () => {
    const result = analyze("Enterprise", 50000, stack(
        "React", "TypeScript", "Spring Boot", "Java", "PostgreSQL", "Redis", "Docker", "Kubernetes", "AWS"
    ));

    assert.equal(result.evaluation, "Reasonable stack.");
    assert.equal(result.badge, "Balanced");
    assert.deepEqual(result.flags, []);
});

test("a typical startup stack gets no penalty", () => {
    const result = analyze("Startup", 500, stack("React", "Express", "PostgreSQL", "Docker"));

    assert.equal(result.scores.total_score, 0);
    assert.equal(result.badge, "Balanced");
});

test("a thin enterprise stack is underengineered and the missing layers are named", () => {
    const result = analyze("Enterprise", 5000, stack("React", "Express"));

    assert.equal(result.scores.necessary_complexity, 31);
    assert.equal(result.scores.underengineering_score, 20);
    assert.equal(result.evaluation, "Underengineered for the project scale.");
    assert.equal(result.badge, "Underengineered");
    assert.deepEqual(result.recommendations, [
        "The stack is light for this scale. Consider adding a database, deployment tooling."
    ]);
});

test("a thin stack is not told to add and remove infrastructure at once", () => {
    const result = analyze("Enterprise", 500, stack("Kubernetes"));

    assert.deepEqual(result.flagNames, ["THIN_STACK_FOR_SCALE"]);
    assert.equal(result.evaluation, "Possibly underengineered.");
});

test("React and Next.js count as one framework, React and Vue as two", () => {
    const same = analyze("Startup", 500, stack("React", "Next.js", "TypeScript", "Express", "PostgreSQL"));
    const mixed = analyze("Startup", 500, stack("React", "Vue", "Express", "PostgreSQL"));

    assert.ok(!same.flagNames.includes("FRONTEND_FRAMEWORK_OVERLOAD"));
    assert.ok(mixed.flagNames.includes("FRONTEND_FRAMEWORK_OVERLOAD"));
});

test("a technology listed under two categories counts once", () => {
    const technologies = [
        ...stack("TypeScript"),
        { name: "TypeScript", category: "Language", complexity_weight: 5 }
    ];

    assert.equal(analyze("Personal", 20, technologies).scores.stack_score, 6);
});

test("an empty selection is not rated", () => {
    for (const scale of ["Personal", "Startup", "Enterprise"]) {
        const result = analyze(scale, 50, []);

        assert.equal(result.evaluation, "No technologies selected yet.");
        assert.equal(result.badge, "Not rated");
        assert.equal(result.risk, "None");
        assert.deepEqual(result.flags, []);
    }
});

test("alternatives are suggested only when the stack is too heavy", () => {
    const heavy = analyze("Personal", 20, stack("React", "Kubernetes"));
    const fine = analyze("Startup", 500, stack("React", "Express", "PostgreSQL", "Docker"));

    assert.equal(heavy.suggestions[0].technology, "Kubernetes");
    assert.equal(fine.suggestions[0].technology, "Current stack");
});

test("generateRadar returns dashboard dimensions from scores", () => {
    const { scores } = analyze("Personal", 25, stack("React", "AWS"));

    assert.deepEqual(generateRadar(scores), {
        frontend: 6,
        backend: 0,
        infrastructure: 9,
        overengineering: 10,
        underengineering: 0
    });
});

test("no combination of technologies produces contradicting results", () => {
    const names = Object.keys(catalog);
    const rank = { None: 0, Low: 1, Medium: 2, High: 3 };
    const severityRank = { LOW: 1, MEDIUM: 2, HIGH: 3 };

    for (const scale of ["Personal", "Startup", "Enterprise"]) {
        for (const users of [0, 99, 100, 1000, 10000]) {
            for (let mask = 0; mask < 2 ** names.length; mask += 7) {
                const technologies = stack(...names.filter((_, index) => mask & (1 << index)));
                const { scores, flags, evaluation, badge, risk, recommendations } = analyze(scale, users, technologies);
                const label = `${scale} / ${users} / ${technologies.map((item) => item.name)}`;
                const saysOver = evaluation.toLowerCase().includes("overengineered");
                const saysUnder = evaluation.toLowerCase().includes("underengineered");

                assert.equal(badge === "Overengineered", saysOver, label);
                assert.equal(badge === "Underengineered", saysUnder, label);
                assert.equal(rank[risk] >= 2, saysOver || saysUnder, label);
                assert.ok(flags.every((flag) => severityRank[flag.severity] <= rank[risk]), label);
                assert.equal(scores.total_score > 0, flags.length > 0, label);
                assert.equal(recommendations[0].includes("looks reasonable"), evaluation === "Reasonable stack.", label);
            }
        }
    }
});
