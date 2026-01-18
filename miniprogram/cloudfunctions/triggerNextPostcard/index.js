// 云函数入口文件
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// Helper to flatten route into list of coordinate objects
function getFlattenedEvents(route) {
    let flatEvents = [];
    if (route && Array.isArray(route)) {
        route.forEach(c => {
            if (c.cities) {
                c.cities.forEach(ci => {
                    if (ci.spots) {
                        ci.spots.forEach(s => {
                            if (s.events) {
                                s.events.forEach(eid => {
                                    flatEvents.push({
                                        country: c.country,
                                        countryName: c.name || c.country,
                                        city: ci.city,
                                        cityName: ci.name || ci.city,
                                        spot: s.spot,
                                        spotName: s.name || s.spot,
                                        eventId: eid
                                    });
                                });
                            }
                        });
                    }
                });
            }
        });
    }
    return flatEvents;
}

exports.main = async (event, context) => {
    const wxContext = cloud.getWXContext();
    let openid = wxContext.OPENID;

    // [DEBUG] Support MCP Testing
    if (!openid && event.debugOpenId) {
        openid = event.debugOpenId;
    }

    // 1. 获取用户数据
    const userRes = await db.collection('users').where({ _openid: openid }).get();
    if (userRes.data.length === 0) return null; // 用户不存在

    const user = userRes.data[0];
    const pet = user.pets && user.pets.length > 0 ? user.pets[0] : null;

    if (!pet) {
        console.error('User has no pets');
        return null;
    }

    // Capture Current Location (PRE-ADVANCE)
    const currentLocation = {
        country: pet.country,
        city: pet.city,
        spot: pet.spot,
        eventId: pet.eventId
    };

    // 2. Fetch Route Tree
    let route = [];
    try {
        const routeRes = await db.collection('game_routes').doc('basic').get();
        if (routeRes.data && routeRes.data.route) {
            route = routeRes.data.route;
        }
    } catch (err) {
        console.error('Failed to fetch game_routes', err);
        return null;
    }

    // 2.1 Resolve Current Location Names
    const flatEvents = getFlattenedEvents(route);
    let currentLocDetailed = null;
    let nextLoc = null;

    if (flatEvents.length > 0) {
        const currentIndex = flatEvents.findIndex(e =>
            e.country === currentLocation.country &&
            e.city === currentLocation.city &&
            e.spot === currentLocation.spot &&
            e.eventId === currentLocation.eventId
        );

        if (currentIndex !== -1) {
            currentLocDetailed = flatEvents[currentIndex];

            // Calculate Next Logic here
            let nextIndex = currentIndex + 1;
            if (nextIndex >= flatEvents.length) nextIndex = 0;
            nextLoc = flatEvents[nextIndex];
        } else {
            // Fallback: If current event not found, wrap to 0? Or defaults.
            // Try to just take 0.
            if (flatEvents.length > 0) nextLoc = flatEvents[0];
        }
    }

    // 3. Fetch Event Content Details (using CURRENT location)
    let selectedEvent = null;
    try {
        if (currentLocation.eventId) {
            const eventRes = await db.collection('game_events').doc(currentLocation.eventId).get();
            selectedEvent = eventRes.data;
        }
    } catch (err) {
        console.warn('Failed to fetch event details', err);
    }

    // Fallback content details
    if (!selectedEvent) {
        selectedEvent = {
            id: currentLocation.eventId,
            eventName: '未知地点',
            texts: { content: '正在探索未知的领域...', summary: '未知旅程' }
        };
    }

    // 4. Construct Postcard (for CURRENT location)
    const now = new Date();

    // Date Formatting (YYYY.MM.DD)
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const day = now.getDate().toString().padStart(2, '0');
    const formattedDate = `${year}.${month}.${day}`;

    // Localized Location Construction
    let locationStr = `${currentLocation.country} · ${currentLocation.city}`;
    let cityNameForAIGC = currentLocation.city;

    if (currentLocDetailed && currentLocDetailed.countryName && currentLocDetailed.cityName) {
        // Use "Country City" per user preference ("中国 北京")
        locationStr = `${currentLocDetailed.countryName} ${currentLocDetailed.cityName}`;
        cityNameForAIGC = currentLocDetailed.cityName;
    } else {
        // Fallback: Query game_locations if route info is missing names
        try {
            const locRes = await db.collection('game_locations').doc(currentLocation.country).get();
            if (locRes.data) {
                const cName = locRes.data.name || currentLocation.country;
                const cityConf = locRes.data.cities ? locRes.data.cities[currentLocation.city] : null;
                const cityN = cityConf ? cityConf.name : currentLocation.city;

                locationStr = `${cName} ${cityN}`;
                cityNameForAIGC = cityN;
            }
        } catch (e) {
            console.warn('[triggerNextPostcard] Fallback location lookup failed', e);
        }
    }

    const newPostcard = {
        _openid: openid,
        triggerTime: now.getTime(),
        generatedTime: now,
        receivedTime: null, // Pending User Open
        isRead: false,
        eventId: currentLocation.eventId,
        imageUrl: '', // Standard field
        location: locationStr,
        date: formattedDate, // Persistent formatted date
        senderId: pet.petId,
        // senderName removed (redundant with petName)
        petName: pet.petName || '咪咪', // FIX: Explicit petName covers sender role
        topic: 'basic', // User Requirement: Topic matches game_route ID
        event_name: selectedEvent.eventName || '未知地点', // User Request: For Prompt Splice
        title: selectedEvent.eventName || '未知地点', // Standard field
        content: selectedEvent.texts ? selectedEvent.texts.content : '', // Standard field
        summary: selectedEvent.texts ? selectedEvent.texts.summary : '', // Standard field

        // Persist Localized Names for future reference
        countryName: currentLocDetailed ? currentLocDetailed.countryName : currentLocation.country,
        cityName: currentLocDetailed ? currentLocDetailed.cityName : currentLocation.city,
        spotName: (currentLocDetailed && currentLocDetailed.spotName) || (selectedEvent && selectedEvent.spotName) || currentLocation.spot,

        isAIGCCompleted: false,
        isReady: false
    };

    // 5. Call setCardToDB (Internal Call)
    // Replaces direct DB add to ensure consistency with generateFirstCard
    const setRes = await cloud.callFunction({
        name: 'setCardToDB',
        data: {
            cardData: newPostcard,
            debugOpenId: openid // Pass implicit openid to inner function 
        }
    });

    if (!setRes.result || !setRes.result.success) {
        throw new Error('Failed to set card to DB');
    }
    const postcardId = setRes.result._id;

    // 6. Calculate Next Location (Logic Moved up)

    if (!nextLoc) {
        console.error('Failed to determine next location');
    } else {
        // 7. Update User Pet to Next Location (IMMEDIATELY)
        if (pet.eventId !== nextLoc.eventId) {
            const updatedPets = user.pets.map(p => {
                if (p.petId === pet.petId) {
                    return {
                        ...p,
                        country: nextLoc.country,
                        countryName: nextLoc.countryName,
                        city: nextLoc.city,
                        cityName: nextLoc.cityName,
                        spot: nextLoc.spot,
                        spotName: nextLoc.spotName,
                        eventId: nextLoc.eventId,
                        // REMOVED: latestPostcardId update (defer to AIGC)
                        updatedTime: Date.now()
                    };
                }
                return p;
            });

            await db.collection('users').where({ _openid: openid }).update({
                data: {
                    pets: updatedPets,
                    updatedTime: db.serverDate()
                }
            });
        }
    }


    // 8. Trigger AIGC (Async / Fire-and-Forget)
    // We do NOT await this, letting the process run in background (or concurrently)
    // Note: depending on Cloud Runtime, this might need 'await' to ensure dispatch, 
    // but the User Request explicitly says "does not need to wait". 
    // We'll perform the call but return immediately.
    cloud.callFunction({
        name: 'triggerAIGC',
        data: {
            postcardId: postcardId,
            type: 'selfie', // Force selfie type for consistent prompt selection
            country: currentLocation.country,
            countryName: currentLocDetailed ? currentLocDetailed.countryName : currentLocation.country,
            city: currentLocation.city,
            cityName: cityNameForAIGC, // PASS LOCALIZED CITY NAME
            spot: currentLocation.spot,
            spotName: (currentLocDetailed && currentLocDetailed.spotName) || (selectedEvent && selectedEvent.spotName) || currentLocation.spot, // Prioritize localized name from Route
            eventId: currentLocation.eventId,
            event_name: (selectedEvent && selectedEvent.eventName) || '未知地点', // PASS EVENT NAME TO WORKER
            raw_event: selectedEvent,
            petName: pet.petName || '咪咪', // PASS PET NAME
            petType: pet.petType || 'cat', // PASS PET TYPE
            avatarUrl: pet.avatarUrl, // PASS AVATAR URL for Img2Img
            currentTexts: selectedEvent.texts,
            openid: openid
        }
    }).then(res => {
        console.log('AIGC Triggered', res);
    }).catch(err => {
        console.error('AIGC Trigger Failed', err);
    });

    // Return Pending Card Immediately
    return { ...newPostcard, _id: postcardId, status: 'pending' };
};
