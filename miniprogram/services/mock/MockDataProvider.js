import {
    LOCATION_DB,
    EVENT_DB,
    MOCK_VARIANT_TEMPLATES,
    MOCK_SUMMARY_TEMPLATES,
    MOCK_CONTENT_TEMPLATES,
    GENERIC_TEXTS
} from '../../data/gameContent';

import {
    CONFIG,
    generateTimeline,
    getDebugState,
    getCurrentStateFromTimeline
} from '../gameConfig';

const STORAGE_KEY = 'wanderpet_data_v17';
const REPLIES_KEY = 'wanderpet_replies_v1';
const DAYS_KEY = 'wanderpet_days_v1';
const START_TIME_KEY = 'wanderpet_start_time';

// Default Route (could be dynamic later)
const DEFAULT_ROUTE = ['country_cn', 'country_jp', 'country_fr', 'country_ch'];

export class MockDataProvider {
    constructor() {
        // 1. Storage Init
        this.cards = wx.getStorageSync(STORAGE_KEY) || [];
        this.replies = wx.getStorageSync(REPLIES_KEY) || [];

        // 2. Time Sync (Strictly 8 AM)
        this._initStartTime();

        // 3. Important Days (Depends on Start Time)
        const storedDays = wx.getStorageSync(DAYS_KEY);
        if (!storedDays || storedDays.length === 0) {
            this.importantDays = this._getDefaultDays();
            this._saveDays(); // Persist immediately
        } else {
            this.importantDays = storedDays;
        }

        // 4. Pre-calculate Timeline
        this.timeline = generateTimeline(CONFIG, LOCATION_DB, EVENT_DB, DEFAULT_ROUTE);
        // 5. Time Travel Debug State
        this.timeOffset = 0; // ms
    }

    _initStartTime() {
        const storedStart = wx.getStorageSync(START_TIME_KEY);
        if (storedStart) {
            this.startTime = new Date(storedStart);
        } else {
            // Force Start Time to be "Current day 8 AM"
            // This ensures Day 1 starts at 08:00, aligning GlobalHour 0 with Hour of Day 8.
            const now = new Date();
            now.setHours(8, 0, 0, 0);
            this.startTime = now;
            wx.setStorageSync(START_TIME_KEY, this.startTime.getTime());
        }
    }

    // ... (rest of methods)

    resetData() {
        this.cards = []; this._save();
        this.replies = []; this._saveReplies();

        this.timeOffset = 0; // Reset Time Travel

        // Reset Start Time to Now
        wx.removeStorageSync(START_TIME_KEY);
        this._initStartTime();

        this.importantDays = this._getDefaultDays();
        this._saveDays();

        // Refresh Timeline
        this.timeline = generateTimeline(CONFIG, LOCATION_DB, EVENT_DB, DEFAULT_ROUTE);

        return true;
    }



    // --- Time Travel Debug Methods ---
    addTimeOffset(hours) {
        this.timeOffset += hours * 60 * 60 * 1000;
        return this.getTimeStatus(); // Return the new status directly
    }

    getTimeStatus() {
        // Virtual Time = Real Server Time + Total Bias
        const realNow = new Date();
        const virtualNow = new Date(realNow.getTime() + this.timeOffset);

        const diffMs = virtualNow - this.startTime;
        const dayIndex = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1; // Day 1 is first day

        return {
            virtualTime: virtualNow,
            dayIndex: Math.max(1, dayIndex),
            totalBiasHours: this.timeOffset / (1000 * 60 * 60)
        };
    }

    _getDefaultDays() {
        const start = this.startTime || new Date();
        const y = start.getFullYear();
        const m = start.getMonth() + 1;
        const d = start.getDate();

        return [{
            id: 'departure',
            title: '出发日',
            dateStr: `${m.toString().padStart(2, '0')}月${d.toString().padStart(2, '0')}日`,
            displayDate: `${y}年${m}月${d}日`,
            fullDate: `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`,
            icon: '🚀',
            type: 'departure',
            isSystem: true
        }];
    }


    // --- Core Game Loop ---

    getPetState() {
        const realNow = new Date();
        const now = new Date(realNow.getTime() + this.timeOffset);
        const diffMs = now - this.startTime;
        const currentGlobalHour = diffMs / (1000 * 60 * 60);

        // --- NAP CALCULATION ---
        const dayIndex = Math.floor(currentGlobalHour / 24);
        const daySeed = Math.floor((this.startTime.getTime() / (1000 * 60 * 60 * 24)) + dayIndex);

        let napStatus = null;
        if ((daySeed % 100) < (CONFIG.napProbability * 100)) {
            const slotOffset = daySeed % (CONFIG.napEndHour - CONFIG.napStartHour - CONFIG.napDuration);
            const napStart = CONFIG.napStartHour + slotOffset;

            const h = now.getHours();
            if (h >= napStart && h < napStart + CONFIG.napDuration) {
                napStatus = { state: 'NAP', desc: '打盹中', icon: '💤', isActive: true };
            }
        }

        // --- DEBUG MODE: REAL TIME ALIGNMENT & ROUTINE ONLY ---

        // 1. Calculate Status from Timeline (includes Transit / Writing)
        // We pass the calculated napStatus into it.
        const status = getCurrentStateFromTimeline(this.timeline, currentGlobalHour, CONFIG, napStatus);

        // 2. Resolve Location Name (Dynamic or Static)
        let locationName = '...';
        if (status.meta && (status.state === 'TRANSIT' || status.state === 'WRITING')) {
            // Dynamic Location from Event
            if (status.meta.type.includes('TRANSIT')) {
                locationName = status.meta.targetCity ? `前往${status.meta.targetCity}` : (status.desc || '旅途中');
            } else if (status.meta.type === 'WRITING') {
                locationName = `${status.meta.country} · ${status.meta.city}`;
            }
        }

        if (locationName === '...') {
            // Fallback to "Where am I based on hour?"
            const locationContext = this._findLocationContext(currentGlobalHour);
            locationName = locationContext.name;
        }

        let text = '...';
        // A. Specific (Spot DB) - Only if exploring/routine in a city
        const locationContext = this._findLocationContext(currentGlobalHour);
        if (locationContext.spotId) {
            const spotData = this._getSpotData(locationContext.spotId);
            if (spotData) {
                let key = 'explore';
                if (status.state === 'SLEEP') key = 'sleep';
                if (status.state === 'REST') key = 'rest';
                if (status.state === 'SOLITUDE') key = 'rest';
                if (status.state === 'WRITING') key = 'writing';
                if (spotData.texts && spotData.texts[key]) {
                    text = this._pickRandom(spotData.texts[key]);
                }
            }
        }

        // B. Generic Fallback
        if (text === '...') {
            let key = 'explore';
            if (status.state === 'SLEEP') key = 'sleep';
            if (status.state === 'REST') key = 'rest';
            if (status.state === 'SOLITUDE') key = 'rest';
            if (status.state === 'WRITING') key = 'writing';
            if (status.state === 'NAP') key = 'nap';
            if (status.state === 'TRANSIT') key = 'transit';

            const pool = GENERIC_TEXTS[key] || GENERIC_TEXTS['explore'];
            text = this._pickRandom(pool);
        }

        this._checkAndGeneratePostcard(currentGlobalHour);

        return {
            ...status,
            text: text,
            location: locationName,
            currentHour: currentGlobalHour
        };
    }

    _checkAndGeneratePostcard(currentGlobalHour) {
        // We use the virtual hour passed in
        // But we also need 'now' for timestamping
        const realNow = new Date();
        const now = new Date(realNow.getTime() + this.timeOffset);
        const writingEvents = this.timeline.filter(e =>
            e.type === 'WRITING' &&
            e.end <= currentGlobalHour
        );

        let changed = false;
        for (const evt of writingEvents) {
            const exists = this.cards.some(c => c.eventId === evt.eventId);
            if (!exists) {
                this._generateCard(evt);
                changed = true;
            }
        }
        if (changed) this._save();
    }

    _generateCard(event) {
        const spot = this._getSpotData(event.spotId);
        const staticEvent = EVENT_DB.find(e => e.id === event.eventId);
        const seed = this._hashComp(event.eventId);

        const contentData = {
            spot: spot ? spot.name : '这里',
            city: event.city || '远方',
            country: event.country || '世界'
        };

        const newCard = {
            id: this.cards.length + 1,
            eventId: event.eventId,
            imageUrl: '/images/placeholder_pet.jpg', // Standard placeholder
            location: `${event.country} · ${event.city}`,
            eventName: staticEvent ? staticEvent.eventName : '一张明信片',
            variantName: this._pickBySeed(MOCK_VARIANT_TEMPLATES, seed, 1, contentData),
            title: this._pickBySeed(MOCK_VARIANT_TEMPLATES, seed, 1, contentData),
            summary: this._pickBySeed(MOCK_SUMMARY_TEMPLATES, seed, 2, contentData),
            content: this._pickBySeed(MOCK_CONTENT_TEMPLATES, seed, 3, contentData),
            petName: '咪咪',
            date: this._formatTime(this.startTime.getTime() + event.end * 3600 * 1000),
            createTime: this.startTime.getTime() + event.end * 3600 * 1000,
            receivedTime: '刚刚',
            favorite: false,
            isLatest: true
        };

        this.cards.forEach(c => c.isLatest = false);
        this.cards.push(newCard);
    }

    // --- Helpers ---

    _findLocationContext(hour) {
        const startCountryKey = DEFAULT_ROUTE[0];
        const startCountry = LOCATION_DB[startCountryKey];
        const startCityKey = Object.keys(startCountry.cities)[0];
        const startContext = {
            name: `${startCountry.name} · ${startCountry.cities[startCityKey].name}`,
            spotId: null
        };

        const activeEvt = this.timeline.find(e => hour >= e.start && hour < e.end);
        if (activeEvt) {
            if (activeEvt.city) {
                return { name: `${activeEvt.country} · ${activeEvt.city}`, spotId: activeEvt.spotId };
            }
            if (activeEvt.type.includes('TRANSIT')) {
                if (activeEvt.targetCountry || activeEvt.targetCity) {
                    return { name: `旅途中 · 前往${activeEvt.targetCountry || activeEvt.targetCity}` };
                }
                return { name: '旅途中' };
            }
        }

        const pastEvents = this.timeline.filter(e => e.end <= hour);
        if (pastEvents.length === 0) return startContext;

        const lastEvt = pastEvents[pastEvents.length - 1];
        if (lastEvt.city) {
            return { name: `${lastEvt.country} · ${lastEvt.city}`, spotId: lastEvt.spotId };
        }
        if (lastEvt.type.includes('TRANSIT')) {
            if (lastEvt.targetCountry && lastEvt.targetCity) {
                return { name: `${lastEvt.targetCountry} · ${lastEvt.targetCity}` };
            }
        }
        return { name: '旅途中' };
    }

    _getSpotData(spotId) {
        if (!spotId) return null;
        for (const cKey in LOCATION_DB) {
            const c = LOCATION_DB[cKey];
            for (const cityKey in c.cities) {
                const city = c.cities[cityKey];
                if (city.spots && city.spots[spotId]) return city.spots[spotId];
            }
        }
        return null;
    }

    _pickRandom(arr) {
        if (!arr || arr.length === 0) return '...';
        return arr[Math.floor(Math.random() * arr.length)];
    }

    _pickBySeed(list, seed, offset, data) {
        if (!list || !list.length) return '';
        const tmpl = list[(seed + offset) % list.length];
        return tmpl.replace(/\{(\w+)\}/g, (_, k) => data[k] || '');
    }

    _hashComp(s) {
        let h = 0;
        for (let i = 0; i < s.length; i++) h = Math.imul(31, h) + s.charCodeAt(i) | 0;
        return Math.abs(h);
    }

    _formatTime(ms) {
        const d = new Date(ms);
        return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
    }

    _save() { wx.setStorageSync(STORAGE_KEY, this.cards); }
    _saveDays() { wx.setStorageSync(DAYS_KEY, this.importantDays); }
    _saveReplies() { wx.setStorageSync(REPLIES_KEY, this.replies); }

    // --- Public API ---

    getImportantDays() {
        if (!this.importantDays || this.importantDays.length === 0) {
            this.importantDays = this._getDefaultDays();
            this._saveDays();
        }
        return this.importantDays;
    }

    addImportantDay(day) {
        if (this.importantDays.length >= 3) return false;
        this.importantDays.push({ ...day, id: Date.now() });
        this._saveDays();
        return true;
    }

    updateImportantDay(id, up) {
        const idx = this.importantDays.findIndex(d => d.id == id);
        if (idx !== -1) {
            this.importantDays[idx] = { ...this.importantDays[idx], ...up };
            this._saveDays();
            return true;
        }
        return false;
    }

    deleteImportantDay(id) {
        const idx = this.importantDays.findIndex(d => d.id == id);
        if (idx !== -1 && !this.importantDays[idx].isSystem) {
            this.importantDays.splice(idx, 1);
            this._saveDays();
            return true;
        }
        return false;
    }

    getAllReplies() { return [...this.replies].sort((a, b) => b.id - a.id); }
    addReply(r) {
        this.replies.push({ ...r, id: Date.now() });
        this._saveReplies();
        return r;
    }

    getAllPostcards() { return [...this.cards].sort((a, b) => b.id - a.id); }
    getPostcard(id) { return this.cards.find(c => c.id == id); }
    getLatestPostcard() { return this.cards.length ? this.cards[this.cards.length - 1] : null; }

    // Debug Trigger
    triggerNextPostcard() {
        const nextEvent = this.timeline.find(e => e.type === 'WRITING' && !this.cards.some(c => c.eventId === e.eventId));
        if (nextEvent) {
            this._generateCard(nextEvent);
            this._save();
            return this.getLatestPostcard();
        }
        return null;
    }

    getFootprints() {
        const cards = this.getAllPostcards();
        const stats = {};
        cards.forEach(card => {
            const parts = card.location.split(' · ');
            const country = parts[0] || '其他';
            const city = parts[1] || '未知';
            if (!stats[country]) stats[country] = {};
            if (!stats[country][city]) {
                stats[country][city] = { count: 0, cover: '', summary: card.summary };
                const cData = Object.values(LOCATION_DB).find(c => c.name === country);
                if (cData) {
                    const ctData = Object.values(cData.cities).find(ct => ct.name === city);
                    if (ctData) stats[country][city].cover = ctData.coverImage;
                }
            }
            stats[country][city].count++;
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
    }

    // --- Missing Methods Implementation ---

    updatePostcard(id, updates) {
        const idx = this.cards.findIndex(c => c.id == id);
        if (idx !== -1) {
            this.cards[idx] = { ...this.cards[idx], ...updates };
            this._save();
            return true;
        }
        return false;
    }

    getCityCollection(cityName) {
        // 1. Find City Config in LOCATION_DB
        let cityData = null;
        let countryName = '';

        // Flatten search
        for (const cKey in LOCATION_DB) {
            const c = LOCATION_DB[cKey];
            const cityKey = Object.keys(c.cities).find(ck => c.cities[ck].name === cityName);
            if (cityKey) {
                cityData = c.cities[cityKey];
                countryName = c.name;
                break;
            }
        }

        if (!cityData || !cityData.spots) {
            return { items: [], unlocked: 0, total: 0 };
        }

        // 2. Build Items List (All Spots)
        const spots = Object.keys(cityData.spots).map(k => ({ ...cityData.spots[k], id: k }));

        // 3. Match with Unlocked Cards
        const items = spots.map(spot => {
            // Find if we have a card for this spot? 
            // Actually `spotId` is in the event.
            // A spot might have multiple events/cards?
            // "Memories" usually maps 1-to-1 with Spots or specific potential events.
            // For now, let's assume if ANY card exists for this spot (or location match), it's unlocked.

            // Loose match: check if any card location matches this city AND maybe implied spot?
            // Since card data only stores "Location String" (Country · City) and "Spot Name" (in content), 
            // it's hard to map back exactly 1-to-1 without SpotID in card. 
            // WAIT, `_generateCard` stores `eventId`. `EVENT_DB` has `spotId`.

            // Let's check matching cards by SpotID via EventDB
            const unlockedCard = this.cards.find(c => {
                const evt = EVENT_DB.find(e => e.id === c.eventId);
                return evt && evt.spotId === spot.id;
            });

            return {
                id: spot.name, // unique key
                coverImage: unlockedCard ? unlockedCard.imageUrl : (spot.coverImage || cityData.coverImage || '/images/mock_scenery.png'),
                name: spot.name,
                isUnlocked: !!unlockedCard,
                cardId: unlockedCard ? unlockedCard.id : null
            };
        });

        const unlockedCount = items.filter(i => i.isUnlocked).length;

        return {
            items: items,
            unlocked: unlockedCount,
            total: items.length
        };
    }

    resetData() {
        this.cards = []; this._save();
        this.replies = []; this._saveReplies();

        this.timeOffset = 0; // Reset Time Travel

        this.startTime = new Date();
        wx.setStorageSync(START_TIME_KEY, this.startTime.getTime());

        this.importantDays = this._getDefaultDays();
        this._saveDays();
    }
}
