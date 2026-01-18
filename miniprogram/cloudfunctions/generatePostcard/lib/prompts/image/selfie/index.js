// Optimized selfie router to avoid path errors and circular dependencies
module.exports = (context) => {
    try {
        // Use volc_ark as the standard tuned prompt for selfies
        return require('./volc_ark')(context);
    } catch (e) {
        console.error('[Selfie Prompt] Error loading prompt:', e);
        return '';
    }
};
