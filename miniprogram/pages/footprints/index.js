const app = getApp();
const db = wx.cloud.database();
const _ = db.command;
const { LOCATION_DB } = require('../../data/gameContent');

Page({
    data: {
        navBarHeight: 44,
        statusBarHeight: 20,
        footprints: [],
        petName: '咪咪'
    },

    onLoad: function () {
        const systemInfo = wx.getSystemInfoSync();
        this.setData({
            statusBarHeight: systemInfo.statusBarHeight
        });

        this.loadData();
    },

    onShow: function () {
        this.loadData();
    },

    loadData: async function (isSilent = false) {
        if (!isSilent) wx.showLoading({ title: '加载中...' });
        try {
            // 1. Fetch user's ready postcards
            const res = await db.collection('postcards')
                .where({
                    _openid: app.globalData.openid,
                    isReady: true
                })
                .orderBy('receivedTime', 'desc')
                .limit(100)
                .get();

            const myCards = res.data;
            const footprintsMap = {}; // Key: CountryCode

            // 2. Iterate LOCATIONS to initialize structure (optional, to sort by config order)
            // Or just build from cards. Let's use LOCATION_DB traverse to ensure order and metadata.

            // Helper to get or create country entry
            const getCountryEntry = (cKey) => {
                if (!footprintsMap[cKey] && LOCATION_DB[cKey]) {
                    footprintsMap[cKey] = {
                        code: cKey,
                        name: LOCATION_DB[cKey].name,
                        flag: LOCATION_DB[cKey].flag,
                        cities: {} // Key: CityCode
                    };
                }
                return footprintsMap[cKey];
            };

            // 3. Process Cards
            myCards.forEach(card => {
                if (!card.location) return;

                let cKey, cityKey;

                // Priority 1: Parse from eventId (Stable: "CN_BJ_SPOT")
                if (card.eventId) {
                    const parts = card.eventId.split('_');
                    if (parts.length >= 2) {
                        cKey = parts[0];
                        cityKey = parts[1];
                    }
                }

                // Priority 2: Fallback to location string parsing (Legacy: "CN · BJ")
                if ((!cKey || !cityKey) && card.location && card.location.includes(' · ')) {
                    const parts = card.location.split(' · ');
                    if (parts.length >= 2) {
                        cKey = parts[0];
                        cityKey = parts[1];
                    }
                }

                if (!cKey || !cityKey) return; // Skip invalid or initial cards

                const countryEntry = getCountryEntry(cKey);
                if (!countryEntry) return; // Unknown country code

                const cityConfig = LOCATION_DB[cKey].cities[cityKey];
                if (!cityConfig) return; // Unknown city code

                // Initialize City Entry if needed
                if (!countryEntry.cities[cityKey]) {
                    countryEntry.cities[cityKey] = {
                        name: cityConfig.name,
                        code: cityKey,
                        count: 0,
                        cover: cityConfig.coverImage || card.imageUrl // Default cover
                    };
                }

                // Increment Count
                countryEntry.cities[cityKey].count++;

                // Update cover to latest card's image if available (and valid)
                // FORCE LOCAL STATIC IMAGE: User requested to use local footprints library. 
                // We disable overriding with card.imageUrl which might be a broken Cloud URL.
                /* 
                if (card.imageUrl && !card.imageUrl.includes('initial_home')) {
                    countryEntry.cities[cityKey].cover = card.imageUrl;
                }
                */
            });

            // 4. Convert Map to Array for Rendering
            // We want array of countries, each having array of cities
            const footprints = Object.values(footprintsMap).map(c => {
                return {
                    name: c.name,
                    flag: c.flag,
                    cities: Object.values(c.cities)
                };
            }).filter(c => c.cities.length > 0); // Only show countries with visited cities

            this.setData({ footprints });

            // Fetch pet name if needed
            // const userRes = await db.collection('users').get(); ...

        } catch (err) {
            console.error('[Footprints] loadData failed', err);
        } finally {
            if (!isSilent) wx.hideLoading();
        }
    },

    onCityTap: function (e) {
        // UI expects 'name' (Chinese) but city_memories logic is robust enough?
        // Wait, city_memories loadMemories uses `options.city` to find by NAME.
        // `city.name === cityName` in city_memories/index.js:39
        // So passing Chinese name "北京" is correct.
        const city = e.currentTarget.dataset.city;
        wx.navigateTo({
            url: `/pages/city_memories/index?city=${city}`
        });
    },

    onPullDownRefresh: function () {
        this.loadData().then(() => {
            wx.stopPullDownRefresh();
        });
    },

    onTabItemTap: function (item) {
        // User Request: Disable automatic refresh
        // this.loadData();
    },

    loadLatest: function () {
        console.log('[Footprints] loadLatest triggered');
        this.loadData(true);
    }
})
