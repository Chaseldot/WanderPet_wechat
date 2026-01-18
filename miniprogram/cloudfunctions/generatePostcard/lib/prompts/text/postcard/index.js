// Avoid circular dependency with config
const defaultPrompt = require('./default');

module.exports = (context) => {
    // Simplify: Always use default prompt for now
    return defaultPrompt(context);
};
