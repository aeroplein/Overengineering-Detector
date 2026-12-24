const frontendCategories = ["frontend", "mobile"];
const backendCategories = ["backend", "language", "database", "cache"];
const infrastructureCategories = ["devops", "cloud"];
const heavyInfrastructureTools = ["kubernetes", "aws", "gcp", "azure", "redis"];

// Next.js is built on React, so the two together count as one framework.
const uiFrameworks = {
    "react": "react",
    "next.js": "react",
    "vue": "vue",
    "angular": "angular",
    "svelte": "svelte"
};

// The stack weight that fits each scale. Below min is too thin, above max is too heavy.
const complexityRangeByScale = {
    Personal: { min: 0, max: 25 },
    Startup: { min: 12, max: 45 },
    Enterprise: { min: 25, max: 75 }
};

const technologyLimitByScale = {
    Personal: 6,
    Startup: 10,
    Enterprise: 15
};

const getComplexityRange = (project) => {
    const range = complexityRangeByScale[project.scale];
    let trafficBonus = 0;

    if (project.daily_users >= 10000) {
        trafficBonus = 12;
    } else if (project.daily_users >= 1000) {
        trafficBonus = 6;
    }

    return { min: range.min + trafficBonus, max: range.max + trafficBonus };
};

// The same technology can be listed under two categories (TypeScript is). Count it once.
const uniqueByName = (technologies) => {
    const byName = new Map();

    for (const technology of technologies) {
        const key = technology.name.trim().toLowerCase();
        const existing = byName.get(key);

        if (!existing || technology.complexity_weight > existing.complexity_weight) {
            byName.set(key, technology);
        }
    }

    return [...byName.values()];
};

const isInCategory = (technology, categories) => categories.includes(technology.category.toLowerCase());

const sumWeights = (technologies, categories) => technologies
    .filter((technology) => isInCategory(technology, categories))
    .reduce((sum, technology) => sum + technology.complexity_weight, 0);

// Severity uses the same limits as the verdict, so a flag can never sound worse than the result.
const getSeverity = (points) => {
    if (points >= 20) {
        return "HIGH";
    }
    if (points >= 10) {
        return "MEDIUM";
    }
    return "LOW";
};

const getMissingLayers = (technologies) => {
    const categories = technologies.map((technology) => technology.category.toLowerCase());
    const missing = [];

    if (!categories.some((category) => ["backend", "language"].includes(category))) {
        missing.push("a backend");
    }
    if (!categories.includes("database")) {
        missing.push("a database");
    }
    if (!categories.some((category) => infrastructureCategories.includes(category))) {
        missing.push("deployment tooling");
    }

    return missing;
};

// Every rule that finds something returns its points. Scores and flags are both built from this list.
const findSignals = (project, technologies) => {
    if (technologies.length === 0) {
        return [];
    }

    const techNames = technologies.map((technology) => technology.name.trim().toLowerCase());
    const appScore = sumWeights(technologies, [...frontendCategories, ...backendCategories]);
    const infrastructureScore = sumWeights(technologies, infrastructureCategories);
    const infrastructureCount = technologies.filter((technology) => {
        return isInCategory(technology, infrastructureCategories);
    }).length;
    const stackScore = appScore + infrastructureScore;
    const range = getComplexityRange(project);
    const signals = [];

    if (stackScore < range.min) {
        const points = range.min - stackScore;
        signals.push({
            flag_name: points >= 20 ? "UNDERENGINEERED_FOR_SCALE" : "THIN_STACK_FOR_SCALE",
            direction: "underengineering",
            points,
            missing: getMissingLayers(technologies)
        });
    }

    const addOverengineering = (flag_name, points) => {
        signals.push({ flag_name, direction: "overengineering", points });
    };

    if (stackScore > range.max) {
        addOverengineering("CONTEXT_MISMATCH", stackScore - range.max);
    }
    if (project.scale === "Personal" && techNames.includes("kubernetes")) {
        addOverengineering("MICROSERVICE_DELUSION", 10);
    }
    if (project.scale === "Personal" && infrastructureCount >= 2) {
        addOverengineering("INFRASTRUCTURE_OVERLOAD", 4);
    }
    // In a stack that is too thin, infrastructure only leads because the app itself is missing.
    if (infrastructureScore > appScore && stackScore >= range.min) {
        addOverengineering("CLOUD_OVERKILL", 6);
    }
    if (technologies.length > technologyLimitByScale[project.scale]) {
        addOverengineering("RESUME_DRIVEN_DEVELOPMENT", 5);
    }

    const heavyToolCount = heavyInfrastructureTools.filter((tool) => techNames.includes(tool)).length;
    if (project.daily_users < 100 && heavyToolCount > 0) {
        addOverengineering("PREMATURE_OPTIMIZATION", heavyToolCount * 4);
    }

    const frameworkCount = new Set(techNames.map((name) => uiFrameworks[name]).filter(Boolean)).size;
    if (frameworkCount >= 2) {
        addOverengineering("FRONTEND_FRAMEWORK_OVERLOAD", (frameworkCount - 1) * 5);
    }

    return signals;
};

const sumPoints = (signals, direction) => signals
    .filter((signal) => signal.direction === direction)
    .reduce((sum, signal) => sum + signal.points, 0);

export const calculateScores = (project, selectedTechnologies) => {
    const technologies = uniqueByName(selectedTechnologies);
    const signals = findSignals(project, technologies);
    const range = getComplexityRange(project);

    const frontend_score = sumWeights(technologies, frontendCategories);
    const backend_score = sumWeights(technologies, backendCategories);
    const infrastructure_score = sumWeights(technologies, infrastructureCategories);
    const penalty_score = sumPoints(signals, "overengineering");
    const underengineering_score = sumPoints(signals, "underengineering");

    let complexity_direction = "balanced";
    if (underengineering_score > penalty_score) {
        complexity_direction = "underengineering";
    } else if (penalty_score > 0) {
        complexity_direction = "overengineering";
    }

    return {
        technology_count: technologies.length,
        frontend_score,
        backend_score,
        infrastructure_score,
        stack_score: frontend_score + backend_score + infrastructure_score,
        necessary_complexity: range.min,
        maximum_complexity: range.max,
        penalty_score,
        underengineering_score,
        // How far the stack is from fitting the project. 0 means it fits.
        total_score: Math.max(penalty_score, underengineering_score),
        complexity_direction
    };
};

const verdicts = {
    empty: {
        evaluation: "No technologies selected yet.",
        risk_level: "None",
        badge: { label: "Not rated", tone: "balanced", description: "Select technologies to get a result." }
    },
    balanced: {
        evaluation: "Reasonable stack.",
        risk_level: "Low",
        badge: { label: "Balanced", tone: "success", description: "The stack fits the scale and user count." }
    },
    slightlyUnder: {
        evaluation: "Slightly thin but acceptable.",
        risk_level: "Low",
        badge: { label: "Acceptable", tone: "balanced", description: "The stack is a little light for the selected scale." }
    },
    slightlyOver: {
        evaluation: "Slightly complex but acceptable.",
        risk_level: "Low",
        badge: { label: "Acceptable", tone: "balanced", description: "The stack is a little more complex than the project needs." }
    },
    under: {
        evaluation: "Possibly underengineered.",
        risk_level: "Medium",
        badge: { label: "Underengineered", tone: "warning", description: "The stack is thin for the selected scale." }
    },
    over: {
        evaluation: "Possibly overengineered.",
        risk_level: "Medium",
        badge: { label: "Overengineered", tone: "warning", description: "The stack carries more complexity than the project needs." }
    },
    highlyUnder: {
        evaluation: "Underengineered for the project scale.",
        risk_level: "High",
        badge: { label: "Underengineered", tone: "danger", description: "The stack is far too thin for the selected scale." }
    },
    highlyOver: {
        evaluation: "Highly overengineered.",
        risk_level: "High",
        badge: { label: "Overengineered", tone: "danger", description: "The stack is far more complex than the project needs." }
    }
};

// The only place where the result is decided. Evaluation, badge and risk level all read from it.
const getVerdict = (scores) => {
    if (scores.technology_count === 0) {
        return verdicts.empty;
    }
    if (scores.total_score === 0) {
        return verdicts.balanced;
    }

    const isUnder = scores.complexity_direction === "underengineering";

    if (scores.total_score >= 20) {
        return isUnder ? verdicts.highlyUnder : verdicts.highlyOver;
    }
    if (scores.total_score >= 10) {
        return isUnder ? verdicts.under : verdicts.over;
    }
    return isUnder ? verdicts.slightlyUnder : verdicts.slightlyOver;
};

export const generateEvaluation = (scores) => getVerdict(scores).evaluation;

export const generateRiskLevel = (scores) => getVerdict(scores).risk_level;

export const generateBadge = (scores) => ({ ...getVerdict(scores).badge });

export const generateFlags = (project, selectedTechnologies) => {
    return findSignals(project, uniqueByName(selectedTechnologies)).map((signal) => ({
        flag_name: signal.flag_name,
        severity: getSeverity(signal.points),
        points: signal.points,
        ...(signal.missing ? { missing: signal.missing } : {})
    }));
};

const recommendationMessages = {
    MICROSERVICE_DELUSION: "Avoid Kubernetes for a personal project. One server or a simple hosting platform is enough.",
    RESUME_DRIVEN_DEVELOPMENT: "Reduce the number of technologies and keep only tools that solve current needs.",
    CLOUD_OVERKILL: "Infrastructure outweighs the application itself. Prefer simpler hosting until the need is clear.",
    PREMATURE_OPTIMIZATION: "Delay Kubernetes, Redis, or cloud complexity until user traffic requires it.",
    FRONTEND_FRAMEWORK_OVERLOAD: "Pick one frontend framework instead of combining several.",
    INFRASTRUCTURE_OVERLOAD: "For a personal project, start with a single deployment tool.",
    CONTEXT_MISMATCH: "The stack is heavier than this scale and user count need. Remove the tools you can do without."
};

const describeThinStack = (flag) => {
    return flag.missing?.length
        ? `The stack is light for this scale. Consider adding ${flag.missing.join(", ")}.`
        : "The stack is light for this scale. Check that it covers the expected traffic and reliability needs.";
};

export const generateRecommendations = (flags, scores) => {
    if (scores?.technology_count === 0) {
        return ["Select the technologies this project uses, then run the analysis again."];
    }
    if (flags.length === 0) {
        return ["The selected stack looks reasonable for the current project profile."];
    }

    return flags.map((flag) => recommendationMessages[flag.flag_name] || describeThinStack(flag));
};

// Alternatives are only offered when the stack is too heavy, and only for the tools that make it heavy.
export const generateSuggestions = (technologies, scores) => {
    if (scores.technology_count === 0) {
        return [{ technology: "Current stack", suggestion: "Nothing to suggest until technologies are selected." }];
    }

    const isTooHeavy = scores.complexity_direction === "overengineering" && scores.total_score >= 10;
    const suggestions = !isTooHeavy ? [] : uniqueByName(technologies)
        .filter((technology) => technology.alternatives && technology.complexity_weight >= 7)
        .sort((left, right) => right.complexity_weight - left.complexity_weight)
        .slice(0, 3)
        .map((technology) => ({
            technology: technology.name,
            suggestion: `If you do not need all of it, look at: ${technology.alternatives}.`
        }));

    return suggestions.length > 0 ? suggestions : [{
        technology: "Current stack",
        suggestion: "No replacements suggested for this result."
    }];
};

export const generateRadar = (scores) => ({
    frontend: scores.frontend_score,
    backend: scores.backend_score,
    infrastructure: scores.infrastructure_score,
    overengineering: scores.penalty_score,
    underengineering: scores.underengineering_score
});
