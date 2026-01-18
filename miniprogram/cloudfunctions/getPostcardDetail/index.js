const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const { postcardId } = event;
    const { OPENID } = cloud.getWXContext();

    if (!postcardId) {
        return { error: 'MISSING_PARAMETER', msg: 'postcardId is required' };
    }

    try {
        // 1. Fetch Postcard Data
        const res = await db.collection('postcards').doc(postcardId).get();
        const card = res.data;

        // Security check: Ensure the card belongs to the user? 
        // Assuming cards are not strictly ACL protected per user in this prototype-ish phase, 
        // but 'game_config' or logic might differ. 
        // For 'postcards' collection, usually we might want to check ownership if strictly private.
        // But for now, let's allow fetching if ID is known (or check _openid if it exists on card).
        if (card._openid && card._openid !== OPENID) {
            // Optional: return { error: 'PERMISSION_DENIED' };
            // Keeping it open for sharing features unless strict privacy requested.
        }

        // 2. Identify File IDs to Sign
        const fileList = [];
        if (card.imageUrl && card.imageUrl.startsWith('cloud://')) {
            fileList.push(card.imageUrl);
        }
        // If there are other image arrays (e.g. 'images' or 'gallery')
        if (Array.isArray(card.images)) {
            card.images.forEach(img => {
                if (img && img.startsWith('cloud://')) fileList.push(img);
            });
        }

        // 3. Get Temp File URLs
        let urlMap = {};
        if (fileList.length > 0) {
            const result = await cloud.getTempFileURL({
                fileList: fileList
            });
            if (result.fileList) {
                result.fileList.forEach(fileItem => {
                    if (fileItem.status === 0) { // Success
                        urlMap[fileItem.fileID] = fileItem.tempFileURL;
                    }
                });
            }
        }

        // 4. Replace in Object
        if (card.imageUrl && urlMap[card.imageUrl]) {
            card.imageUrl = urlMap[card.imageUrl];
        }
        if (Array.isArray(card.images)) {
            card.images = card.images.map(img => urlMap[img] || img);
        }

        // --- Date Formatting ---
        let formattedDate = '';
        const dateSource = card.createTime || card.triggerTime || new Date();
        try {
            const d = new Date(dateSource);
            const year = d.getFullYear();
            const month = (d.getMonth() + 1).toString().padStart(2, '0');
            const day = d.getDate().toString().padStart(2, '0');
            formattedDate = `${year}.${month}.${day}`;
        } catch (e) {
            console.warn('[getPostcardDetail] Date format failed', e);
        }
        card.date = formattedDate;

        // --- Localization ---
        if (card.location && card.location.includes('·')) {
            try {
                const [cCode, cityCode] = card.location.split('·').map(s => s.trim());
                if (cCode) {
                    const locRes = await db.collection('game_locations').doc(cCode).get();
                    if (locRes.data) {
                        const countryConf = locRes.data;
                        const cName = countryConf.name || cCode;
                        const cityConf = countryConf.cities ? countryConf.cities[cityCode] : null;
                        const cityName = cityConf ? cityConf.name : (cityCode || '');
                        card.location = `${cName} ${cityName}`;
                    }
                }
            } catch (e) {
                console.warn('[getPostcardDetail] Location lookup failed', e);
            }
        }

        // 5. Enhance Text/Content
        // Ensure defaults if missing
        if (!card.title) card.title = '未命名的回忆';
        if (!card.content) card.content = '（好像忘记写什么了...）';

        // 5.1 Backfill petName if missing (for legacy cards)
        if (!card.petName) {
            try {
                // Try to find the user's pet name
                const ownerOpenId = card._openid || OPENID;
                const userRes = await db.collection('users').where({ _openid: ownerOpenId }).get();
                if (userRes.data && userRes.data.length > 0) {
                    const user = userRes.data[0];
                    if (user.pets && user.pets.length > 0) {
                        card.petName = user.pets[0].name;
                    }
                }
            } catch (ignore) {
                // Ignore error, just fallback default
            }
        }
        if (!card.petName) card.petName = '你的伙伴';

        return {
            success: true,
            data: card
        };

    } catch (err) {
        console.error('[getPostcardDetail] Error:', err);
        return {
            success: false,
            error: err.toString() // Return error string for debug
        };
    }
};
