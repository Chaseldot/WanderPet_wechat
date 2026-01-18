const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const { OPENID } = cloud.getWXContext();
    const openid = OPENID || event.debugOpenId;

    if (!openid) return { success: false, error: 'NO_OPENID' };

    try {
        // Check if user already exists
        const checkRes = await db.collection('users').where({ _openid: openid }).get();
        if (checkRes.data.length > 0) {
            return { success: false, error: 'USER_EXISTS', user: checkRes.data[0] };
        }

        const now = Date.now();
        const dateObj = new Date(now);
        // Format YYYY-MM-DD using local time (simple approach, or UTC)
        // Since cloud functions might be UTC, adding offset for CN if needed
        // For simplicity, just use simple ISO slice or locale date
        const dateStr = dateObj.toISOString().split('T')[0];
        // Use user provided pet name or default
        const petName = event.petName || '咪咪';
        const petType = event.petType || 'cat'; // Default to cat
        const avatarUrl = event.avatarUrl || '';
        const personality = event.personality || []; // Array of strings
        const memories = event.memories || '';

        let initialPet = {
            petId: 'pet_' + now,
            petName: petName,
            petType: petType, // Store petType
            avatarUrl: avatarUrl,
            personality: personality,
            memories: memories,
            country: 'CN',
            city: 'BJ',
            spot: 'HOME',
            eventId: null,
            lastWriteTime: 0,
            lastDeliveredTime: 0,
            importantDays: [
                {
                    id: 'departure',
                    title: '出发去旅行',
                    dateStr: dateStr,
                    fullDate: dateStr,
                    icon: '🚀',
                    isSystem: true
                }
            ]
        };

        try {
            // Fetch initial route position
            const routeRes = await db.collection('game_routes').doc('basic').get();
            if (routeRes.data && routeRes.data.route && routeRes.data.route.length > 0) {
                const firstCountry = routeRes.data.route[0];
                if (firstCountry.cities && firstCountry.cities.length > 0) {
                    const firstCity = firstCountry.cities[0];
                    if (firstCity.spots && firstCity.spots.length > 0) {
                        const firstSpot = firstCity.spots[0];
                        initialPet.country = firstCountry.country;
                        initialPet.countryName = firstCountry.name || firstCountry.country;
                        initialPet.city = firstCity.city;
                        initialPet.cityName = firstCity.name || firstCity.city;
                        initialPet.spot = firstSpot.spot;
                        initialPet.spotName = firstSpot.name || firstSpot.spot;
                        // Initialize with first event if available
                        if (firstSpot.events && firstSpot.events.length > 0) {
                            initialPet.eventId = firstSpot.events[0];
                        }
                    }
                }
            }
        } catch (err) {
            console.error('Failed to fetch initial route:', err);
            // Fallback to defaults already set
        }

        const newUser = {
            _openid: openid,
            startTime: now,       // Game global start time
            timeOffset: 0,        // Virtual time offset
            createdTime: db.serverDate(),
            updatedTime: db.serverDate(),
            pets: [initialPet]
        };

        await db.collection('users').add({ data: newUser });
        return { success: true, user: newUser };

    } catch (err) {
        console.error('[Cloud] createAccount failed', err);
        return { success: false, error: err };
    }
};
