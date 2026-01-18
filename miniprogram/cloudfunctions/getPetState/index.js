const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const CONFIG = {
    // --- Routine Schedule ---
    sleepStart: 23, sleepEnd: 7,
    exploreStart: 7, exploreEnd: 17,
    restStart: 17, restEnd: 20,
    solitudeStart: 20, solitudeEnd: 23,
};
const STATE_COLORS = {
    EXPLORING: '#F5A623', // Warm Orange
    SLEEP: '#8E44AD',     // Deep Purple
    REST: '#4CD964',      // Fresh Green
    WRITING: '#4A90E2',   // Calm Blue
    NAP: '#FF6B6B',       // Soft Pink/Red
    SOLITUDE: '#50E3C2',  // Teal (Mental Peace)
    TRANSIT: '#20C997',   // Ocean Green
    INIT: '#BDBDBD'       // Neutral Grey
};
const STATE_CONFIG = {
    // Range in Minutes (0 - 1439)
    // [Start, End)
    SLEEP: { range: [1380, 420], desc: '夜深了，正在熟睡...', icon: '💤', color: '#8E44AD' }, // 23:00 - 07:00
    EXPLORE: { range: [420, 1020], desc: '正在外面探索世界呢', icon: '📸', color: '#F5A623' }, // 07:00 - 17:00
    REST: { range: [1020, 1200], desc: '正在喝下午茶休息', icon: '🍵', color: '#4CD964' },     // 17:00 - 20:00
    SOLITUDE: { range: [1200, 1380], desc: '正在安静地独处', icon: '✨', color: '#50E3C2' }    // 20:00 - 23:00
};

function getStatusByTime(dateObj) {
    const totalMinutes = dateObj.getHours() * 60 + dateObj.getMinutes();

    for (const key in STATE_CONFIG) {
        const conf = STATE_CONFIG[key];
        const [start, end] = conf.range;

        // Handle Cross-Day Range (e.g. 23:00 - 07:00 means >23:00 OR <07:00)
        if (start > end) {
            if (totalMinutes >= start || totalMinutes < end) {
                return { key, ...conf };
            }
        } else {
            if (totalMinutes >= start && totalMinutes < end) {
                return { key, ...conf };
            }
        }
    }
    // Fallback
    return { key: 'EXPLORE', ...STATE_CONFIG.EXPLORE };
}

exports.main = async (event, context) => {
    const { OPENID } = cloud.getWXContext();
    let openid = OPENID || event.debugOpenId;

    // 1. 获取用户偏移量 (time_bias)
    const userRes = await db.collection('users').where({ _openid: openid }).get();
    if (userRes.data.length === 0) return { error: 'USER_NOT_FOUND' };
    const user = userRes.data[0];
    const timeOffset = user.timeOffset || 0;

    // 2. 计算虚拟时间
    const virtualTimeMs = Date.now() + timeOffset;

    // 核心：强制转为北京时间 (UTC+8)
    const beijingTimeStr = new Date(virtualTimeMs).toLocaleString('en-US', { timeZone: 'Asia/Shanghai' });
    const beijingDate = new Date(beijingTimeStr);

    // 3. 状态计算
    const status = getStatusByTime(beijingDate);

    // 4. 获取动态文案 (从 game_texts/generic)
    let stateText = status.desc; // Default fallback
    try {
        const textsRes = await db.collection('game_texts').doc('generic').get();
        const genericTexts = textsRes.data.texts || {};

        // Map keys: EXPLORE -> explore, SLEEP -> sleep, REST -> rest, SOLITUDE -> solitude
        const textKey = status.key.toLowerCase();
        const textList = genericTexts[textKey];

        if (textList && Array.isArray(textList) && textList.length > 0) {
            const randomIndex = Math.floor(Math.random() * textList.length);
            stateText = textList[randomIndex];
        }
    } catch (err) {
        console.error('[getPetState] Failed to fetch generic texts', err);
    }

    // 6. Enrich Location Names (From DB) -> (From User Data)
    const pet = (user.pets && user.pets.length > 0) ? user.pets[0] : {};
    const { country = '', city = '', spot = '', countryName = '', cityName = '', spotName = '' } = pet;

    let finalCountryName = countryName || country;
    let finalCityName = cityName || city;
    let finalSpotName = spotName || spot;
    const locationDisplay = `${finalCountryName} ${finalCityName}`;

    // 5. Check for Postcards (Simplified Logic per Request)
    let latestPostcardId = '';
    let latestPostcard = null; // Always return the object if available
    let isNew = false; // Flag to tell frontend to show modal

    if (user.pets && user.pets.length > 0 && user.pets[0].latestPostcardId) {
        latestPostcardId = user.pets[0].latestPostcardId;

        try {
            const cardRes = await db.collection('postcards').doc(latestPostcardId).get();
            const card = cardRes.data;

            console.log('[getPetState] Check Card:', {
                id: latestPostcardId,
                isReady: card.isReady,
                receivedTime: card.receivedTime
            });

            // --- Auto-Receive Logic (User Request) ---
            if (card && !card.receivedTime) {
                const nowRecv = new Date(virtualTimeMs); // Use virtual time
                await db.collection('postcards').doc(latestPostcardId).update({
                    data: { receivedTime: nowRecv }
                });
                card.receivedTime = nowRecv;
                console.log('[getPetState] Auto-marked receivedTime (Virtual):', nowRecv);
            }

            // --- Date Formatting (User Request) ---
            let formattedDate = '';
            const dateSource = card.createTime || card.triggerTime || new Date();
            try {
                const d = new Date(dateSource);
                const year = d.getFullYear();
                const month = (d.getMonth() + 1).toString().padStart(2, '0');
                const day = d.getDate().toString().padStart(2, '0');
                formattedDate = `${year}.${month}.${day}`;
            } catch (e) {
                console.warn('[getPetState] Date format failed', e);
            }

            // --- Localize Postcard Location ---
            let localizedLocation = card.location || locationDisplay;

            if (card.location && card.location.includes('·')) {
                const [cCode, cityCode] = card.location.split('·').map(s => s.trim());
                if (cCode && cityCode) {
                    // Defines fallback strategy: Use current pet location if codes match
                    const useFallbackIfMatching = () => {
                        if (user.pets && user.pets.length > 0) {
                            const p = user.pets[0];
                            if (cCode === p.country && cityCode === p.city) {
                                localizedLocation = locationDisplay; // Use the known good localized string
                                console.log('[getPetState] Used fallback locationDisplay:', localizedLocation);
                            }
                        }
                    };

                    try {
                        // 优先使用 game_locations 数据库
                        const locRes = await db.collection('game_locations').doc(cCode).get();
                        if (locRes.data) {
                            const countryConf = locRes.data;
                            const cName = countryConf.name || cCode;
                            const cityConf = countryConf.cities ? countryConf.cities[cityCode] : null;
                            const cityName = cityConf ? cityConf.name : cityCode;
                            localizedLocation = `${cName} ${cityName}`;
                        } else {
                            useFallbackIfMatching();
                        }
                    } catch (locErr) {
                        console.warn('[getPetState] Failed to resolve location from DB:', locErr);
                        useFallbackIfMatching();
                    }
                }
            }

            latestPostcard = {
                ...card,
                location: localizedLocation,
                date: formattedDate
            };

        } catch (err) {
            console.error('[getPetState] Error checking postcard status', err);
        }
    }

    console.log('[getPetState] Final Response - isNew:', isNew, 'latestPostcardId:', latestPostcardId);

    return {
        state: status.key,
        desc: status.key === 'EXPLORE' ? '探索中' : (status.key === 'SLEEP' ? '睡觉中' : '休息中'),
        text: stateText,
        icon: status.icon,
        color: status.color,

        // Location Info
        location: locationDisplay,
        country: country,
        city: city,
        spot: spot,
        countryName: finalCountryName,
        cityName: finalCityName,
        spotName: finalSpotName,

        virtualTime: virtualTimeMs,
        timeOffset: timeOffset,
        dayIndex: Math.floor((virtualTimeMs - (user.startTime || virtualTimeMs)) / (1000 * 60 * 60 * 24)) + 1,

        // Simplified Postcard API
        latestPostcardId: latestPostcardId,
        latestPostcard: latestPostcard, // Full object or null
        isNew: isNew, // Boolean flag

        // Pet Info
        petName: pet.petName || '咪咪',
        avatarUrl: pet.avatarUrl || ''
    };
};
