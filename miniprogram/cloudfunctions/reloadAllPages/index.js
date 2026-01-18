const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
    const { OPENID } = cloud.getWXContext();

    try {
        console.log('[reloadAllPages] Start for user:', OPENID);

        // 1. Fetch User Document (Pet State)
        // Similar to getPetState logic
        const userRes = await db.collection('users').where({ _openid: OPENID }).get();

        let user = null;
        let petStatus = null;
        let virtualTime = null;

        if (userRes.data.length > 0) {
            user = userRes.data[0];

            // Calculate Virtual Time
            const now = Date.now();
            const lastSyncRealTime = user.lastSyncTime ? new Date(user.lastSyncTime).getTime() : now;
            const lastSyncVirtualTime = user.virtualTime ? new Date(user.virtualTime).getTime() : now;
            const timeDiff = now - lastSyncRealTime;
            const virtualTimeMs = lastSyncVirtualTime + timeDiff; // 1:1 progression
            virtualTime = new Date(virtualTimeMs);

            // Fetch Latest Postcard if exists
            let latestPostcard = null;
            if (user.pets && user.pets.length > 0 && user.pets[0].latestPostcardId) {
                const cardRes = await db.collection('postcards').doc(user.pets[0].latestPostcardId).get();
                latestPostcard = cardRes.data;
            }

            petStatus = {
                pets: user.pets || [],
                virtualTime: virtualTime,
                latestPostcard: latestPostcard
            };
        } else {
            // User not initialized, return empty/needs-login state
            // But usually this function is called after login check.
            console.warn('[reloadAllPages] User not found.');
        }

        // 2. Fetch Gallery
        const galleryRes = await db.collection('postcards')
            .where({
                _openid: OPENID,
                receivedTime: _.exists(true)
            })
            .orderBy('receivedTime', 'desc')
            .limit(50) // Limit to 50 to ensure getTempFileURL reliability
            .get();

        const gallery = galleryRes.data;

        // 3. User Stats
        const userProfile = {
            totalCards: gallery.length, // approximation if limit hit, but ok for now
            daysSinceJoin: user ? Math.floor((Date.now() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24)) : 0,
            userInfo: user ? user.userInfo : {}
        };

        // 4. Batch Sign URLs
        const validFileIDs = [];

        // Helper to collect IDs from a card
        const collectIDs = (card) => {
            if (card.imageUrl && card.imageUrl.startsWith('cloud://')) validFileIDs.push(card.imageUrl);
            // optimize: we only sign cover imageUrl for gallery list usually.
            // If we need full details, user calls getPostcardDetail.
        };

        if (latestPostcard) collectIDs(latestPostcard);
        gallery.forEach(card => collectIDs(card));

        let urlMap = {};
        if (validFileIDs.length > 0) {
            // Deduplicate
            const uniqueIDs = [...new Set(validFileIDs)];
            const fileRes = await cloud.getTempFileURL({ fileList: uniqueIDs });
            if (fileRes.fileList) {
                fileRes.fileList.forEach(f => {
                    if (f.status === 0) urlMap[f.fileID] = f.tempFileURL;
                });
            }
        }

        // Apply URLs
        if (latestPostcard && latestPostcard.imageUrl && urlMap[latestPostcard.imageUrl]) {
            latestPostcard.imageUrl = urlMap[latestPostcard.imageUrl];
        }
        gallery.forEach(card => {
            if (card.imageUrl && urlMap[card.imageUrl]) {
                card.imageUrl = urlMap[card.imageUrl];
            }
        });

        // Ensure update in petStatus
        if (petStatus && latestPostcard) {
            petStatus.latestPostcard = latestPostcard;
        }

        return {
            success: true,
            data: {
                petStatus,
                gallery,
                userProfile
            }
        };

    } catch (err) {
        console.error('[reloadAllPages] Error:', err);
        return {
            success: false,
            error: err.toString()
        };
    }
};
