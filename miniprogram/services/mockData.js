import {
    LOCATION_DB,
    EVENT_DB,
    MOCK_VARIANT_TEMPLATES,
    MOCK_SUMMARY_TEMPLATES,
    MOCK_CONTENT_TEMPLATES,
    GENERIC_TEXTS
} from '../data/gameContent';

import {
    CONFIG,
    generateTimeline,
    getCurrentStateFromTimeline,
    getDebugState
} from './gameConfig';

const STORAGE_KEY = 'wanderpet_data_v17';
const REPLIES_KEY = 'wanderpet_replies_v1';
const DAYS_KEY = 'wanderpet_days_v1';
const START_TIME_KEY = 'wanderpet_start_time';

// Default Route (could be dynamic later)
const DEFAULT_ROUTE = ['country_cn', 'country_jp', 'country_fr', 'country_ch'];

class MockService {
    constructor() {
        // 1. Storage Init
        this.cards = wx.getStorageSync(STORAGE_KEY) || [];
        this.replies = wx.getStorageSync(REPLIES_KEY) || [];

        // 2. Time Sync (Do this FIRST so days can use it)
        const storedStart = wx.getStorageSync(START_TIME_KEY);
        if (storedStart) {
            this.startTime = new Date(storedStart);
        } else {
            this.startTime = new Date(); // Default to Now
            this.startTime.setHours(8, 0, 0, 0); // Normalize to 8 AM if fresh start
            wx.setStorageSync(START_TIME_KEY, this.startTime.getTime());
        }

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
    }

    _getDefaultDays() {
        // Use current time as default departure if startTime not yet set (init) 
        // OR use this.startTime if called from Reset.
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
            // targetDate removed to allow dynamic "Next Occurrence" calc in frontend (memorial/index.js)
            // ensuring "Today" handling works for day 0.
            type: 'departure',
            isSystem: true
        }];
    }

    _getDateStr(date) {
        const y = date.getFullYear();
        const m = (date.getMonth() + 1).toString().padStart(2, '0');
        const d = date.getDate().toString().padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    // --- Core Game Loop ---

    getPetStatus() {
        const now = new Date();
        const diffMs = now - this.startTime;
        const currentGlobalHour = diffMs / (1000 * 60 * 60);

        // --- NAP CALCULATION ---
        // Use Global Hour for consistent seed
        const dayIndex = Math.floor(currentGlobalHour / 24);
        // Cast to integer for stable seed
        const daySeed = Math.floor((this.startTime.getTime() / (1000 * 60 * 60 * 24)) + dayIndex);

        let napStatus = null;
        // Nap Check: 30% chance
        if ((daySeed % 100) < (CONFIG.napProbability * 100)) {
            // Determine Nap Slot for today via seed
            const slotOffset = daySeed % (CONFIG.napEndHour - CONFIG.napStartHour - CONFIG.napDuration);
            const napStart = CONFIG.napStartHour + slotOffset;

            // Check against Real Time Hour (since we're in debug mode)
            const h = now.getHours();
            if (h >= napStart && h < napStart + CONFIG.napDuration) {
                napStatus = { state: 'NAP', desc: '打盹中', icon: '💤', isActive: true };
            }
        }

        // --- DEBUG MODE: REAL TIME ALIGNMENT & ROUTINE ONLY ---
        // 1. Resolve Location Context (Keep using global flow for location stability)
        const locationContext = this._findLocationContext(currentGlobalHour);
        const locationName = locationContext.name;

        // 2. Resolve Activity State (Routine + Nap Only, Real Time)
        const hourOfDay = now.getHours();
        const status = getDebugState(hourOfDay, CONFIG, napStatus);

        // 3. Resolve Content (Dual Layer)
        let text = '...';
        // A. Specific (Spot DB)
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

        // B. Generic Fallback (If no specific text found)
        if (text === '...') {
            let key = 'explore';
            if (status.state === 'SLEEP') key = 'sleep';
            if (status.state === 'REST') key = 'rest';
            if (status.state === 'SOLITUDE') key = 'rest';
            if (status.state === 'WRITING') key = 'writing';
            if (status.state === 'NAP') key = 'nap';

            if (status.state === 'TRANSIT') key = 'transit'; // Simplified for debug

            const pool = GENERIC_TEXTS[key] || GENERIC_TEXTS['explore'];
            text = this._pickRandom(pool);
        }

        // 3. Trigger Postcard Check (Side Effect)
        this._checkAndGeneratePostcard(currentGlobalHour);

        return {
            ...status,
            text: text,
            location: locationName,
            currentHour: currentGlobalHour
        };
    }

    // Check if we passed a WRITING event end-time
    _checkAndGeneratePostcard(currentGlobalHour) {
        // Find events that are 'WRITING', strictly ended, and not collected.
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

        // Generate Content
        const staticEvent = EVENT_DB.find(e => e.id === event.eventId);

        // Use hash for content stability
        const seed = this._hashComp(event.eventId);

        const contentData = {
            spot: spot ? spot.name : '这里',
            city: event.city || '远方',
            country: event.country || '世界'
        };

        const newCard = {
            id: this.cards.length + 1,
            eventId: event.eventId,
            imageUrl: '/images/placeholder_pet.jpg', // Placeholder
            location: `${event.country} · ${event.city}`,
            eventName: staticEvent ? staticEvent.eventName : '一张明信片',
            // Mock Content Generation
            variantName: this._pickBySeed(MOCK_VARIANT_TEMPLATES, seed, 1, contentData),
            title: this._pickBySeed(MOCK_VARIANT_TEMPLATES, seed, 1, contentData),
            summary: this._pickBySeed(MOCK_SUMMARY_TEMPLATES, seed, 2, contentData),
            content: this._pickBySeed(MOCK_CONTENT_TEMPLATES, seed, 3, contentData),

            petName: '咪咪',
            date: this._formatTime(this.startTime.getTime() + event.end * 3600 * 1000), // Card Date = Completion Time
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
        // Default Start Context (Before any event)
        // Check route[0] -> LOCATION_DB
        const startCountryKey = DEFAULT_ROUTE[0];
        const startCountry = LOCATION_DB[startCountryKey];
        const startCityKey = Object.keys(startCountry.cities)[0];
        const startContext = {
            name: `${startCountry.name} · ${startCountry.cities[startCityKey].name}`,
            spotId: null
        };

        // 1. Check for Active Event
        const activeEvt = this.timeline.find(e => hour >= e.start && hour < e.end);
        if (activeEvt) {
            if (activeEvt.city) {
                return { name: `${activeEvt.country} · ${activeEvt.city}`, spotId: activeEvt.spotId };
            }
            // Active Transit
            if (activeEvt.type.includes('TRANSIT')) {
                if (activeEvt.targetCountry || activeEvt.targetCity) {
                    return { name: `旅途中 · 前往${activeEvt.targetCountry || activeEvt.targetCity}` };
                }
                return { name: '旅途中' };
            }
        }

        // 2. Look Backwards (Gap Filler)
        // Find the last event that ended before or at 'hour'
        const pastEvents = this.timeline.filter(e => e.end <= hour);

        if (pastEvents.length === 0) {
            return startContext; // Start at Origin
        }

        // Loop back through past events to find the last "Stable Location"
        // Stable = Writing or Buffer or Completed Transit

        const lastEvt = pastEvents[pastEvents.length - 1];

        // If last event was City/Writing/Buffer -> We are still there
        if (lastEvt.city) {
            return { name: `${lastEvt.country} · ${lastEvt.city}`, spotId: lastEvt.spotId };
        }

        // If last event was TRANSIT -> We have arrived at Target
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

    // --- Public API / Legacy Wrappers ---

    getImportantDays() {
        // Self-healing: If somehow empty, restore default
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
    getDepartureDay() {
        // Use logic helper safely
        const days = this.getImportantDays();
        return days.find(d => d.id === 'departure');
    }

    // Debug Trigger: Advance time to next writing event
    addNextPostcard() {
        // For debugging, we can't truly "Add" without shifting time.
        // But we can force-find the next uncollected event and "Generate" it as if time passed.
        // Or simply "Shift" start time back by 24 hours to simulate a day passing?

        // Better: Just generate the next card in sequence regardless of time, for Preview Safety.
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
                // Find cover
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

    resetData() {
        this.cards = []; this._save();
        this.replies = []; this._saveReplies();

        // Reset Time FIRST
        this.startTime = new Date();
        wx.setStorageSync(START_TIME_KEY, this.startTime.getTime());

        // Then Reset Days Logic (using new time)
        this.importantDays = this._getDefaultDays();
        this._saveDays();
    }
}

export const mockService = new MockService();
