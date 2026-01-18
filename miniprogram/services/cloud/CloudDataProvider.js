import {
    LOCATION_DB,
    EVENT_DB,
    MOCK_VARIANT_TEMPLATES,
    GENERIC_TEXTS
} from '../../data/gameContent';

// A provider that connects to WeChat Cloud Functions
export class CloudDataProvider {
    constructor() {
        this.envId = 'wanderpet-4gcsg6tbc44278c9'; // User's Env ID
        wx.cloud.init({ env: this.envId });
        this.db = wx.cloud.database();
        this._petStateCache = null;
    }

    async checkLogin() {
        try {
            const res = await wx.cloud.callFunction({
                name: 'login',
                data: {}
            });
            if (res.result && res.result.success) {
                return res.result.user;
            }
        } catch (err) {
            console.error('[Cloud] login failed', err);
        }
        return null;
    }

    async getPetState() {
        try {
            const res = await wx.cloud.callFunction({
                name: 'getPetState',
                data: {}
            });

            if (res.result.error === 'USER_NOT_FOUND') {
                console.warn('[Cloud] User not found, initializing...');
                // Future: handle auto-registration
            }

            const state = {
                state: res.result.state,
                desc: res.result.desc,
                location: res.result.locationName || res.result.location, // Use Name from backend
                icon: res.result.icon,
                text: res.result.text,
                color: res.result.color || '#F5A623',
                virtualTime: res.result.virtualTime, // Keep as number (timestamp) to avoid iOS Date issues
                dayIndex: res.result.dayIndex,
                latestPostcardId: res.result.latestPostcardId
            };
            this._petStateCache = state;
            return state;
        } catch (err) {
            console.error('[Cloud] getPetState failed', err);
            return {
                state: 'ERROR',
                desc: '信号丢失',
                location: '时空缝隙',
                icon: '📡',
                text: '正在尝试重连项目星系...',
                color: '#BDBDBD'
            };
        }
    }

    async triggerNextPostcard() {
        try {
            const res = await wx.cloud.callFunction({
                name: 'triggerNextPostcard',
                data: {}
            });
            return res.result;
        } catch (err) {
            console.error('[Cloud] triggerNextPostcard failed', err);
            return null;
        }
    }

    async addTimeOffset(hours) {
        try {
            const res = await wx.cloud.callFunction({
                name: 'updateTimeOffset',
                data: {
                    addHours: hours
                }
            });
            // 纯解耦，后端只返回 success, 不返回 newState
            if (res.result && res.result.success) {
                return true;
            }
        } catch (err) {
            console.error('[Cloud] addTimeOffset failed', err);
        }
        return null;
    }

    // --- Postcard Methods ---

    async getLatestPostcard() {
        try {
            const res = await this.db.collection('postcards')
                .where({ isReady: true })
                .orderBy('receivedTime', 'desc')
                .limit(1)
                .get();
            return res.data[0] || null;
        } catch (err) {
            console.error('[Cloud] getLatestPostcard failed', err);
            return null;
        }
    }

    async getAllPostcards() {
        try {
            const res = await this.db.collection('postcards')
                .where({ isReady: true })
                .orderBy('receivedTime', 'desc')
                .get();
            return res.data;
        } catch (err) {
            console.error('[Cloud] getAllPostcards failed', err);
            return [];
        }
    }

    async getPostcard(id) {
        if (!id) {
            console.warn('[Cloud] getPostcard called with invalid id:', id);
            return null;
        }
        try {
            const res = await this.db.collection('postcards').doc(id).get();
            return res.data;
        } catch (err) {
            console.error('[Cloud] getPostcard failed', id, err);
            return null;
        }
    }

    async updatePostcard(id, updates) {
        try {
            await this.db.collection('postcards').doc(id).update({
                data: updates
            });
            return true;
        } catch (err) {
            console.error('[Cloud] updatePostcard failed', err);
            return false;
        }
    }

    // --- Other Methods (Stubs) ---

    async getCityCollection(cityName) {
        // 1. Find City Config in LOCATION_DB
        let cityData = null;
        let countryName = '';

        // Flatten search in LOCATION_DB
        for (const cKey in LOCATION_DB) {
            const c = LOCATION_DB[cKey];
            // Match Name OR Code (e.g. "北京" or "BJ")
            const cityKey = Object.keys(c.cities).find(ck => {
                const city = c.cities[ck];
                return city.name === cityName || city.code === cityName;
            });
            if (cityKey) {
                cityData = c.cities[cityKey];
                countryName = c.name;
                break;
            }
        }

        // 2. Fetch User's Postcards (Async)
        const allCards = await this.getAllPostcards();

        if (!cityData || !cityData.spots) {
            console.warn('[Cloud] City config not found for:', cityName);
            // Fallback: Return what we have matching the raw string
            const relevantCards = allCards.filter(c => c.location && c.location.includes(cityName));
            return {
                items: relevantCards.map(c => ({
                    id: c._id,
                    cardId: c._id,
                    coverImage: c.imageUrl,
                    isUnlocked: true,
                    title: c.title || '回忆',
                    variantName: c.location,
                    date: this._formatTime(c.receivedTime)
                })),
                unlocked: relevantCards.length,
                total: relevantCards.length // Dynamic total since we don't know the capacity
            };
        }

        const targetCityName = cityData.name; // Canonical Chinese Name

        // 3. Build Items List
        const spots = Object.keys(cityData.spots).map(k => ({ ...cityData.spots[k], id: k }));

        const items = spots.map(spot => {
            const spotId = spot.id;

            // Find if we have a card for this spot (linked via eventId)
            const unlockedCard = allCards.find(c => {
                if (!c.eventId) return false;
                const evt = EVENT_DB.find(e => e.id === c.eventId);
                return evt && evt.spotId === spotId;
            });

            // Format Date Helper
            let dateStr = '';
            if (unlockedCard && unlockedCard.receivedTime) {
                const d = new Date(unlockedCard.receivedTime);
                dateStr = `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
            }

            return {
                id: spot.name, // unique key for UI
                coverImage: unlockedCard ? unlockedCard.imageUrl : (spot.coverImage || cityData.coverImage), // Show spot/city cover if locked
                name: spot.name,
                title: unlockedCard ? unlockedCard.title : spot.name, // Use card title or spot name
                variantName: unlockedCard ? unlockedCard.location : `${countryName} · ${targetCityName}`,
                isUnlocked: !!unlockedCard,
                cardId: unlockedCard ? unlockedCard._id : null,
                date: dateStr
            };
        });

        const unlockedCount = items.filter(i => i.isUnlocked).length;

        // Ensure at least one item? No, valid to be 0/Total.
        return {
            items: items,
            unlocked: unlockedCount,
            total: items.length
        };
    }

    _formatTime(timeVal) {
        if (!timeVal) return '';
        const d = new Date(timeVal);
        return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
    }

    async getImportantDays() {
        try {
            // Fetch user info for start time
            const res = await this.db.collection('users').get();
            let startTime = Date.now();

            if (res.data && res.data.length > 0) {
                const user = res.data[0];
                startTime = user.startTime || (user.createTime ? new Date(user.createTime).getTime() : Date.now());
            }

            const dateObj = new Date(startTime);
            const y = dateObj.getFullYear();
            const m = dateObj.getMonth() + 1;
            const d = dateObj.getDate();

            const departureDay = {
                id: 'departure',
                title: '出发日',
                dateStr: `${m.toString().padStart(2, '0')}月${d.toString().padStart(2, '0')}日`,
                displayDate: `${y}年${m}月${d}日`,
                fullDate: `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`,
                icon: '🚀',
                type: 'departure',
                isSystem: true
            };

            // TODO: Fetch user-defined important days from 'days' collection if needed
            return [departureDay];
        } catch (err) {
            console.error('[Cloud] getImportantDays failed', err);
            // Fallback to avoid breaking UI, using current time as approximation if fetch fails
            const now = new Date();
            return [{
                id: 'departure',
                title: '出发日',
                dateStr: `${now.getMonth() + 1}月${now.getDate()}日`,
                displayDate: `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`,
                fullDate: `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`,
                icon: '🚀',
                type: 'departure',
                isSystem: true
            }];
        }
    }
    async addImportantDay(day) { return false; }
    async updateImportantDay(id, up) { return false; }
    async deleteImportantDay(id) { return false; }

    async getAllReplies() { return []; }
    async addReply(r) { return r; }

    async getFootprints() {
        try {
            const cards = await this.getAllPostcards();
            const stats = {};
            cards.forEach(card => {
                if (!card.location) return;
                const parts = card.location.split(' · ');
                const rawCountry = parts[0] || '其他';
                const rawCity = parts[1] || '未知';

                let countryName = rawCountry;
                let cityName = rawCity;
                let cityCover = '';

                // Lookup Config
                const cData = Object.values(LOCATION_DB).find(c => c.name === rawCountry || c.code === rawCountry);
                if (cData) {
                    countryName = cData.name; // Use Chinese Name
                    const ctData = Object.values(cData.cities).find(ct => ct.name === rawCity || ct.code === rawCity);
                    if (ctData) {
                        cityName = ctData.name; // Use Chinese Name
                        cityCover = ctData.coverImage;
                    }
                }

                if (!stats[countryName]) stats[countryName] = {};
                if (!stats[countryName][cityName]) {
                    stats[countryName][cityName] = { count: 0, cover: cityCover, summary: card.summary };
                }
                stats[countryName][cityName].count++;
            });

            return Object.keys(stats).map(cName => {
                const cData = Object.values(LOCATION_DB).find(c => c.name === cName);
                return {
                    name: cName,
                    flag: cData ? cData.flag : '🌍',
                    cities: Object.keys(stats[cName]).map(ctName => ({
                        name: ctName,
                        count: stats[cName][ctName].count,
                        cover: stats[cName][ctName].cover,
                        summary: stats[cName][ctName].summary
                    }))
                };
            });
        } catch (err) {
            console.error('[Cloud] getFootprints failed', err);
            return [];
        }
    }

    async resetData() {
        try {
            wx.showLoading({ title: '重置中...', mask: true });
            const res = await wx.cloud.callFunction({
                name: 'resetUserData',
                data: {}
            });
            wx.hideLoading();

            if (res.result && res.result.success) {
                this._petStateCache = null;
                return true;
            }
            throw new Error('Reset failed on server');
        } catch (err) {
            wx.hideLoading();
            console.error('[Cloud] resetData failed', err);
            throw err;
        }
    }

    getTimeStatus() {
        return {
            virtualTime: this._petStateCache ? this._petStateCache.virtualTime : Date.now(),
            dayIndex: this._petStateCache ? this._petStateCache.dayIndex : 1
        };
    }
}
