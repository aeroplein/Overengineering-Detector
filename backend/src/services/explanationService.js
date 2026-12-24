const count = (amount, singular, plural) => `${amount} ${amount === 1 ? singular : plural}`;

const describeFit = (scores) => {
    const range = `${scores.necessary_complexity} to ${scores.maximum_complexity}`;
    const points = count(scores.total_score, "point", "points");

    if (scores.complexity_direction === "underengineering") {
        return `The stack weighs ${scores.stack_score}, which is ${points} below the fitting range of ${range}.`;
    }
    if (scores.complexity_direction === "balanced") {
        return `The stack weighs ${scores.stack_score}, which is inside the fitting range of ${range}.`;
    }
    if (scores.stack_score > scores.maximum_complexity) {
        return `The stack weighs ${scores.stack_score}, which is above the fitting range of ${range}. With all flags counted, that makes ${points} of extra complexity.`;
    }
    return `The total weight (${scores.stack_score}) is not the problem, but the choice of tools is: the flags add ${points} of extra complexity.`;
};

// A plain summary built from the scores. No AI model is involved.
export const generateExplanation = ({ project, scores, evaluation, recommendations }) => {
    const summary = `${project.name}: ${project.scale} scale, ${count(project.daily_users, "daily user", "daily users")}, ${count(scores.technology_count, "technology", "technologies")}.`;

    if (scores.technology_count === 0) {
        return `${summary} ${recommendations[0]}`;
    }

    return `${summary} ${describeFit(scores)} Result: ${evaluation}`;
};
