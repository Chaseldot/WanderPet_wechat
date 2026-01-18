
// --- Refactored Data Loader V18 ---
// Loads data from /data/content/*.json and merges them to match the original structure.

// --- Refactored Data Loader V18 ---
// Loads data from /data/content/*.json and merges them to match the original structure.

const LOCATIONS = require('./content/locations.js');
const EVENTS = require('./content/events.js');
const TEMPLATES = require('./content/templates.js');
const STATE_TEXTS = require('./content/state_texts.js');

// --- Helper: Merge State Texts into Location DB ---
// We want to inject the text arrays from state_texts.json into the corresponding spots in LOCATIONS.
// This preserves the structure expected by MockDataProvider: spot.texts.explore = [...]

function mergeLocationDB() {
    // Deep copy LOCATIONS to ensure we have a fresh object
    const db = JSON.parse(JSON.stringify(LOCATIONS));

    Object.keys(db).forEach(countryKey => {
        const country = db[countryKey];
        if (!country.cities) return;

        Object.keys(country.cities).forEach(cityKey => {
            const city = country.cities[cityKey];
            if (!city.spots) return;

            Object.keys(city.spots).forEach(spotKey => {
                const spot = city.spots[spotKey];

                // Check if we have specific texts for this spot
                if (STATE_TEXTS[spotKey]) {
                    spot.texts = STATE_TEXTS[spotKey];
                }
            });
        });
    });
    return db;
}

// --- Exports (Maintaining Original Interfaces) ---

const LOCATION_DB = mergeLocationDB();

// Events are directly usable
const EVENT_DB = EVENTS;

// Templates are destructured from the templates object
const MOCK_VARIANT_TEMPLATES = TEMPLATES.mockVariantTemplates;
const MOCK_SUMMARY_TEMPLATES = TEMPLATES.mockSummaryTemplates;
const MOCK_CONTENT_TEMPLATES = TEMPLATES.mockContentTemplates;
const GENERIC_TEXTS = TEMPLATES.genericTexts;

const ROUTE = ['CN', 'JP', 'FR', 'CH'];
const CONFIG = {
    writingStartHour: 16,
    writingDuration: 2,
    cityPreTransitDelay: 2,
    countryPreTransitDelay: 0,
    cityTransitDuration: 6,
    countryFarewellDuration: 4,
    countryTransitDuration: 12,
    countryNewChapterDuration: 12,
    sleepStart: 23, sleepEnd: 7,
    exploreStart: 7, exploreEnd: 17,
    restStart: 17, restEnd: 20,
    solitudeStart: 20, solitudeEnd: 23,
    napStartHour: 7, napEndHour: 23,
    napProbability: 0.3, napDuration: 2,
    simulationStartHour: 8
};

module.exports = {
    LOCATION_DB,
    EVENT_DB,
    MOCK_VARIANT_TEMPLATES,
    MOCK_SUMMARY_TEMPLATES,
    MOCK_CONTENT_TEMPLATES,
    GENERIC_TEXTS,
    ROUTE,
    CONFIG,
    TEMPLATES,
    STATE_TEXTS
};
