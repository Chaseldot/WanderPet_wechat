/**
 * WanderPet Game Logic Hyperparameters & State Helpers
 * 
 * V18 Cleanup:
 * - Removed legacy 'Timeline Engine' (generateTimeline, calculateMetrics)
 * - Retained CONFIG constants and generic state helpers.
 */

export const CONFIG = {
    // --- Routine Schedule ---
    sleepStart: 23, sleepEnd: 7,
    exploreStart: 7, exploreEnd: 17,
    restStart: 17, restEnd: 20,
    solitudeStart: 20, solitudeEnd: 23,

    // Nap
    napStartHour: 7, napEndHour: 23,
    napProbability: 0.3, napDuration: 2,
    simulationStartHour: 8
};

// Start Palette for Status Badges (Soft/Premium Colors)
export const STATE_COLORS = {
    EXPLORING: '#F5A623', // Warm Orange
    SLEEP: '#8E44AD',     // Deep Purple
    REST: '#4CD964',      // Fresh Green
    WRITING: '#4A90E2',   // Calm Blue
    NAP: '#FF6B6B',       // Soft Pink/Red
    SOLITUDE: '#50E3C2',  // Teal (Mental Peace)
    TRANSIT: '#20C997',   // Ocean Green
    INIT: '#BDBDBD'       // Neutral Grey
};

// Simplified Routine Logic (Compatible with Cloud Logic)
export function getRoutineState(h, config, napStatus) {
    // 1. Nap Check
    if (napStatus && napStatus.isActive) {
        return { state: 'NAP', desc: '打盹中', icon: '💤', color: STATE_COLORS.NAP };
    }

    // 2. Sleep Check
    // Handle cross-day sleep (e.g. 23:00 to 07:00)
    const isSleep = (config.sleepStart > config.sleepEnd)
        ? (h >= config.sleepStart || h < config.sleepEnd)
        : (h >= config.sleepStart && h < config.sleepEnd);

    if (isSleep) {
        return { state: 'SLEEP', desc: '熟睡中', icon: '🌙', color: STATE_COLORS.SLEEP };
    }

    // 3. Routine Check
    if (h >= config.exploreStart && h < config.restStart) {
        return { state: 'EXPLORING', desc: '探索中', icon: '📸', color: STATE_COLORS.EXPLORING };
    }
    if (h >= config.restStart && h < config.solitudeStart) {
        return { state: 'REST', desc: '休憩中', icon: '🍵', color: STATE_COLORS.REST };
    }
    // Solitude (Evening)
    return { state: 'SOLITUDE', desc: '独处中', icon: '✨', color: STATE_COLORS.SOLITUDE };
}

// Helper for Debug components if they need it
export function getDebugState(hourOfDay, config, napStatus) {
    return getRoutineState(hourOfDay, config, napStatus);
}
