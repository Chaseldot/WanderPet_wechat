// Simplified prompt router to avoid circular dependency
module.exports = (context) => {
    try {
        // We use default for now. If we need specific ones, 
        // they should be handled without importing the main config.
        return require('./default')(context);
    } catch (e) {
        return '';
    }
};
