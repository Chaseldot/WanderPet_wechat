const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
    const { OPENID } = cloud.getWXContext();
    let openid = OPENID || event.debugOpenId;
    const { mode = 'initial' } = event; // 'initial' | 'delete'

    if (!openid) return { success: false, error: 'NO_OPENID' };

    try {
        if (mode === 'delete') {
            // --- Mode: Delete Account ---
            const userRes = await db.collection('users').where({ _openid: openid }).get();
            if (userRes.data.length > 0) {
                const user = userRes.data[0];
                const pets = user.pets || [];
                const filesToDelete = [];

                // 1. Collect Avatar Images
                pets.forEach(pet => {
                    const avatarUrl = pet.avatarUrl;
                    if (avatarUrl && avatarUrl.startsWith('cloud://') && avatarUrl.includes('/avatars/')) {
                        if (!filesToDelete.includes(avatarUrl)) {
                            filesToDelete.push(avatarUrl);
                        }
                    }
                });

                // 2. Collect Postcard Images
                try {
                    const cardsRes = await db.collection('postcards').where({ _openid: openid }).get();
                    if (cardsRes.data.length > 0) {
                        cardsRes.data.forEach(card => {
                            if (card.imageUrl && card.imageUrl.startsWith('cloud://') && card.imageUrl.includes('/postcards/')) {
                                if (!filesToDelete.includes(card.imageUrl)) {
                                    filesToDelete.push(card.imageUrl);
                                }
                            }
                        });
                    }
                } catch (cardErr) {
                    console.error('[Reset] Failed to fetch postcards for cleanup', cardErr);
                }

                if (filesToDelete.length > 0) {
                    try {
                        console.log('[Reset] Deleting files:', filesToDelete);
                        // Cloud deleteFile limit is 50, batch if needed (rare for single user reset but good practice)
                        const batchSize = 50;
                        for (let i = 0; i < filesToDelete.length; i += batchSize) {
                            const batch = filesToDelete.slice(i, i + batchSize);
                            await cloud.deleteFile({ fileList: batch });
                        }
                    } catch (delErr) {
                        console.error('[Reset] Failed to delete files', delErr);
                    }
                }
            }

            // 1. Delete all user data
            await db.collection('users').where({ _openid: openid }).remove();
            // 2. Delete all postcards
            await db.collection('postcards').where({ _openid: openid }).remove();
            // 3. Delete all replies
            await db.collection('replies').where({ _openid: openid }).remove();

            return { success: true, message: 'Account deleted' };
        }

        if (mode === 'initial') {
            // --- Mode: Reset to Initial ---

            // 1. Fetch User (to preserve Pet Identity if needed? User wants "Just Registered" stats)
            // But "Just Registered" means existing user doc is kept, but data reset.
            // AND we need to generate the first card.

            const userRes = await db.collection('users').where({ _openid: openid }).get();
            if (userRes.data.length === 0) return { success: false, error: 'User not found' };

            const user = userRes.data[0];
            // Preserve basic pet info but reset location
            let currentPet = user.pets && user.pets.length > 0 ? user.pets[0] : {
                petId: 'pet_' + Date.now(),
                petName: '咪咪'
            };

            // 2. Fetch Initial Route Position (Same as before)
            let startLocation = {
                country: 'CN',
                city: 'BJ',
                spot: 'HOME',
                eventId: null
            };

            try {
                const routeRes = await db.collection('game_routes').doc('basic').get();
                if (routeRes.data && routeRes.data.route && routeRes.data.route.length > 0) {
                    const firstCountry = routeRes.data.route[0];
                    if (firstCountry.cities && firstCountry.cities.length > 0) {
                        const firstCity = firstCountry.cities[0];
                        if (firstCity.spots && firstCity.spots.length > 0) {
                            const firstSpot = firstCity.spots[0];
                            startLocation.country = firstCountry.country;
                            startLocation.city = firstCity.city;
                            startLocation.spot = firstSpot.spot;
                            if (firstSpot.events && firstSpot.events.length > 0) {
                                startLocation.eventId = firstSpot.events[0];
                            }
                        }
                    }
                }
            } catch (routeErr) {
                console.warn('Failed to fetch initial route, using defaults', routeErr);
            }

            // 3. Reset User Progress
            const updatedPet = {
                ...currentPet,
                ...startLocation,
                lastWriteTime: 0,
                lastDeliveredTime: 0
            };

            await db.collection('users').where({ _openid: openid }).update({
                data: {
                    startTime: Date.now(),
                    timeOffset: 0,
                    updatedTime: db.serverDate(),
                    pets: [updatedPet]
                }
            });

            // 4. Cleanup Postcard Images (New Addition)
            try {
                const cardsRes = await db.collection('postcards').where({ _openid: openid }).get();
                const filesToDelete = [];
                if (cardsRes.data.length > 0) {
                    cardsRes.data.forEach(card => {
                        if (card.imageUrl && card.imageUrl.startsWith('cloud://') && card.imageUrl.includes('/postcards/')) {
                            filesToDelete.push(card.imageUrl);
                        }
                    });
                }
                if (filesToDelete.length > 0) {
                    console.log('[Reset-Initial] Cleaning up postcard images:', filesToDelete);
                    const batchSize = 50;
                    for (let i = 0; i < filesToDelete.length; i += batchSize) {
                        const batch = filesToDelete.slice(i, i + batchSize);
                        await cloud.deleteFile({ fileList: batch });
                    }
                }
            } catch (cleanupErr) {
                console.warn('[Reset] Failed to clean up postcard images during reset', cleanupErr);
            }

            // 4. Clear Postcards
            await db.collection('postcards').where({ _openid: openid }).remove();
            // 5. Clear Replies
            await db.collection('replies').where({ _openid: openid }).remove();

            // 6. Generate First Card (Key Addition)
            await cloud.callFunction({
                name: 'generateFirstCard',
                data: {
                    petName: updatedPet.petName,
                    avatarUrl: updatedPet.avatarUrl, // Pass existing avatar
                    openid: openid // Pass explicitly
                }
            });

            return { success: true, message: 'Reset to initial state' };
        }

        return { success: false, error: 'Invalid mode' };

    } catch (err) {
        console.error('[Cloud] resetUserData failed', err);
        return { success: false, error: err };
    }
};
