const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

/**
 * Helper to update or create a document with a static ID
 */
async function syncDocument(collectionName, docId, data) {
    try {
        const payload = {
            ...data,
            updatedTime: db.serverDate()
        };
        // Use set to overwrite/create, ensuring clean state matching the source
        await db.collection(collectionName).doc(docId).set({
            data: payload
        });
        return { success: true, collection: collectionName, docId };
    } catch (err) {
        // If collection doesn't exist, generic error might occur (though 'set' usually handles doc creation)
        console.error(`[Sync] Failed to sync ${collectionName}/${docId}`, err);
        return { success: false, collection: collectionName, docId, error: err.message };
    }
}

exports.main = async (event, context) => {
    let {
        CONFIG,
        LOCATION_DB,
        EVENT_DB,
        ROUTE,
        STATE_TEXTS,
        TEMPLATES
    } = event;

    // --- Migration Mode ---
    if (event.migrateFromAppConfig) {
        try {
            console.log('[Sync] Attempting migration from app_config...');
            const legacyRes = await db.collection('app_config').doc('game_content').get();
            const legacyData = legacyRes.data;

            if (legacyData) {
                console.log('[Sync] Legacy data found.');
                if (!CONFIG) CONFIG = legacyData.CONFIG;
                if (!LOCATION_DB) LOCATION_DB = legacyData.LOCATION_DB;
                if (!EVENT_DB) EVENT_DB = legacyData.EVENT_DB;
                if (!ROUTE) ROUTE = legacyData.ROUTE;
                if (!STATE_TEXTS) STATE_TEXTS = legacyData.STATE_TEXTS;
                if (!TEMPLATES) TEMPLATES = legacyData.TEMPLATES;
            }
        } catch (err) {
            console.error('[Sync] Failed to read legacy app_config', err);
            return { success: false, error: 'Legacy app_config read failed: ' + err.message };
        }
    }

    const promises = [];

    // 1. game_config
    if (CONFIG) {
        promises.push(syncDocument('game_config', 'main', CONFIG));
    }

    // 2. game_locations (Multiple Docs: per country)
    if (LOCATION_DB) {
        Object.keys(LOCATION_DB).forEach(countryKey => {
            const countryData = LOCATION_DB[countryKey];
            const docId = countryKey;
            promises.push(syncDocument('game_locations', docId, countryData));
        });
    }

    // 3. game_events (Multiple Docs: per event)
    if (EVENT_DB && Array.isArray(EVENT_DB)) {
        EVENT_DB.forEach(evt => {
            // Robust check: Ensure event has ID and spotId (although mock might default it)
            if (evt.id) {
                // Ensure spotId is explicitly validated or we fallback?
                // For now, assume data quality is handled by json source.
                // We sync the entire object including spotId, weight, conditions etc.
                promises.push(syncDocument('game_events', evt.id, evt));
            }
        });
    }

    // 4. game_routes (Reconstruct Full Tree for Navigation)
    if (ROUTE && LOCATION_DB) {
        // Helper to reconstruct full tree
        const fullRoute = ROUTE.map(countryCode => {
            const countryData = LOCATION_DB[countryCode];
            if (!countryData) return { country: countryCode };

            const cityEntries = countryData.cities ? Object.entries(countryData.cities) : [];
            const cities = cityEntries.map(([cityKey, cityVal]) => {
                const spotEntries = cityVal.spots ? Object.entries(cityVal.spots) : [];
                const spots = spotEntries.map(([spotKey, spotVal]) => {
                    // Find events for this spot
                    const spotEvents = EVENT_DB ? EVENT_DB.filter(e => e.spotId === spotKey).map(e => e.id) : [];

                    return {
                        ...spotVal,
                        spot: spotKey,
                        events: spotEvents
                    };
                });

                return {
                    ...cityVal,
                    city: cityKey,
                    spots: spots
                };
            });

            return {
                ...countryData,
                country: countryCode,
                cities: cities
            };
        });

        promises.push(syncDocument('game_routes', 'basic', { route: fullRoute }));
    }

    // 5. game_texts 
    // Logic changed: genericTexts as ONE doc, stateTexts as MULTIPLE docs

    // 5a. Generic Texts
    if (TEMPLATES && TEMPLATES.genericTexts) {
        // Keep genericTexts intact as one document 'generic'
        promises.push(syncDocument('game_texts', 'generic', {
            texts: TEMPLATES.genericTexts
        }));
    }

    // 5b. State Texts (Spot specific texts)
    if (STATE_TEXTS) {
        Object.keys(STATE_TEXTS).forEach(spotId => {
            const content = STATE_TEXTS[spotId];
            promises.push(syncDocument('game_texts', spotId, { texts: content }));
        });
    }

    // 6. game_postcard_templates
    const postcardTemplates = {};
    if (TEMPLATES) {
        if (TEMPLATES.mockVariantTemplates) postcardTemplates.mockVariantTemplates = TEMPLATES.mockVariantTemplates;
        if (TEMPLATES.mockSummaryTemplates) postcardTemplates.mockSummaryTemplates = TEMPLATES.mockSummaryTemplates;
        if (TEMPLATES.mockContentTemplates) postcardTemplates.mockContentTemplates = TEMPLATES.mockContentTemplates;
    }
    if (Object.keys(postcardTemplates).length > 0) {
        promises.push(syncDocument('game_postcard_templates', 'main', postcardTemplates));
    }

    const results = await Promise.all(promises);

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    return {
        success: failCount === 0,
        stats: {
            total: results.length,
            success: successCount,
            fail: failCount
        },
        errors: results.filter(r => !r.success)
    };
};
