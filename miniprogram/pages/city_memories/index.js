const { LOCATION_DB, EVENT_DB } = require('../../data/gameContent');
const util = require('../../utils/util');

const app = getApp();
const db = wx.cloud.database();
const _ = db.command;

Page({
    data: {
        navBarHeight: 44,
        cityName: '',
        memories: [],
        statusBarHeight: 20
    },

    onLoad: async function (options) { // Async for user fetch
        const systemInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        this.setData({
            statusBarHeight: systemInfo.statusBarHeight,
            cityName: options.city || '未知城市'
        });

        await this.loadUserProfile();
        this.loadMemories(options.city);
    },

    loadUserProfile: async function () {
        try {
            // Get user info from globalData or DB
            if (app.globalData.userInfo) {
                this.setData({ userInfo: app.globalData.userInfo });
            }

            // Allow DB fetch if global is missing or we want fresh pet name
            const wxContext = await wx.cloud.callFunction({ name: 'login' }); // Simple way to get openid if needed, or just query users
            const db = wx.cloud.database();
            const userRes = await db.collection('users').get();
            if (userRes.data.length > 0) {
                const user = userRes.data[0];
                const pet = user.pets && user.pets.length > 0 ? user.pets[0] : null;
                this.setData({
                    petInfo: {
                        name: pet ? pet.petName : '咪咪',
                        avatar: (pet && pet.avatarUrl) ? pet.avatarUrl : (user.avatarUrl || '../../images/avatar_mock.png')
                        // Prioritize pet avatar, then user, then mock
                    }
                });
            }
        } catch (e) {
            console.error('Failed to load user profile', e);
            // Fallback
            this.setData({
                petInfo: { name: '咪咪', avatar: '../../images/avatar_mock.png' }
            });
        }
    },

    loadMemories: async function (cityName, isSilent = false) {
        if (!isSilent) wx.showLoading({ title: '加载中...' });
        try {
            // Replicating GameService.getCityCollection logic locally

            // 1. Find City Config in LOCATION_DB
            let cityData = null;
            // Iterate Countries
            for (const cKey in LOCATION_DB) {
                const country = LOCATION_DB[cKey];
                if (country.cities) {
                    for (const cityKey in country.cities) {
                        const city = country.cities[cityKey];
                        if (city.name === cityName) {
                            cityData = city;
                            break;
                        }
                    }
                }
                if (cityData) break;
            }

            if (!cityData) {
                console.error('City not found:', cityName);
                this.setData({ memories: [] });
                return;
            }

            // 2. Identify all relevant events for this city
            const spotKeys = Object.keys(cityData.spots || {});

            // Filter EVENT_DB for events belonging to these spots
            const cityEvents = EVENT_DB.filter(evt => spotKeys.includes(evt.spotId));

            const items = cityEvents.map(evt => {
                // Find Spot Name from Helper
                const spotConf = cityData.spots[evt.spotId];
                return {
                    eventId: evt.id, // e.g. CN_BJ_01
                    title: evt.eventName,
                    desc: '探索回忆...', // Placeholder or fetch detailed text if needed
                    summary: '', // postcard.summary
                    spotName: spotConf ? spotConf.name : '未知地点', // e.g. 故宫
                    coverImage: cityData.coverImage || '',
                    isUnlocked: false,
                    cardId: null,
                    receivedTime: null
                };
            });

            // 3. Unlocked Count
            let unlockedCount = 0;

            // 4. Fetch User's Unlocked Postcards
            // We fetch ALL unlocked cards to be safe, client-side filtering is cheap enough for MVP
            const res = await db.collection('postcards')
                .where({
                    _openid: app.globalData.openid,
                    isReady: true
                })
                .get();

            const unlockedCards = res.data;

            // 5. Merge Data
            items.forEach(item => {
                // Exact Match
                const card = unlockedCards.find(c => c.eventId === item.eventId);

                if (card) {
                    item.isUnlocked = true;
                    item.cardId = card._id;
                    item.coverImage = card.imageUrl || cityData.coverImage || '';
                    item.receivedTime = card.receivedTime;
                    // item.desc used to be card.title, now user wants summary displayed elsewhere
                    // keeping old desc logic or defaulting to placeholder?
                    item.desc = card.title || item.desc;
                    item.summary = card.summary || '';   // Field for UI
                    unlockedCount++;

                    // console.log(`[CityMemories] Unlocked: ${item.eventId} -> ${card._id}`);
                }
            });

            const targetIndex = this.data.currentSwiperIndex || 0;
            this.setData({
                cityName: cityName,
                memories: items,
                stats: {
                    current: targetIndex + 1,
                    unlockedCount: unlockedCount,
                    total: items.length
                },
                currentSwiperIndex: targetIndex,
                currentItem: items[targetIndex] || {}
            });
        } catch (err) {
            console.error('[CityMemories] load failed', err);
            wx.showToast({ title: '加载失败', icon: 'none' });
        } finally {
            if (!isSilent) wx.hideLoading();
        }
    },

    onSwiperChange: function (e) {
        const index = e.detail.current;
        this.setData({
            currentSwiperIndex: index,
            currentItem: this.data.memories[index] || {}
        });
    },

    onCardPreview: function (e) {
        const item = e.currentTarget.dataset.item;
        if (!item.isUnlocked) {
            wx.showToast({ title: '这个故事还没解锁哦', icon: 'none' });
            return;
        }
        // Preview Cover Image
        // Check if coverImage is local or cloud path
        // If could path, we might need temp URL, but <image> handles it. 
        // For previewImage, we need http/https.

        // If imagePath is 'cloud://...', previewImage supports it? 
        // wx.previewImage supports cloud IDs.

        const imageUrl = item.coverImage;
        if (imageUrl) {
            wx.previewImage({
                urls: [imageUrl]
            });
        }
    },

    onDetailTap: function (e) {
        const item = e.currentTarget.dataset.item;
        if (!item.isUnlocked) return;

        const id = item.cardId;
        wx.navigateTo({
            url: `/pages/detail/index?id=${id}&isLatest=false`
        });
    },

    onShareAppMessage: function () {
        const { stats, cityName } = this.data;
        return {
            title: `我在${cityName}收集到了 ${stats.unlockedCount} 个回忆瞬间！`,
            path: `/pages/footprints/index` // Redirect to footprints mainly
        };
    },

    onBack: function () {
        wx.navigateBack();
    },

    loadLatest: function () {
        console.log('[CityMemories] loadLatest triggered');
        this.loadMemories(this.data.cityName, true);
    }
})
