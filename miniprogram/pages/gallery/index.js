import { mockService } from '../../services/mockData';

const app = getApp();

Page({
    data: {
        navBarHeight: 44,
        statusBarHeight: 20,
        currentYear: new Date().getFullYear(),
        currentMonth: new Date().getMonth() + 1,
        totalCards: 0,

        allCards: [], // Populated from service

        // Render Columns
        leftCol: [],
        rightCol: [],
        showFavoritesOnly: false,
        filterCity: null,
        scrollTop: 0,
        scrollIntoViewId: '',
        monthOptions: [],
        monthMap: {}
    },

    onLoad: function (options) {
        const systemInfo = wx.getSystemInfoSync();
        this.setData({
            statusBarHeight: systemInfo.statusBarHeight
        });

        // Check for city filter
        if (options && options.city) {
            this.setData({
                filterCity: options.city
            });
            wx.setNavigationBarTitle({ title: options.city });
        }

        this.loadData();
    },

    onShow: function () {
        // Refresh data when returning from Detail (e.g. favorite status changed)
        this.loadData();
    },

    loadData: function () {
        let cards = mockService.getAllPostcards();

        // Apply City Filter
        if (this.data.filterCity) {
            cards = cards.filter(c => c.location && c.location.includes(this.data.filterCity));
        }

        this.setData({ allCards: cards }, () => {
            this.layoutImages();

            // Sync Header Date with the Latest Card (Top of List)
            if (cards.length > 0) {
                const latest = cards[0]; // Sorted desc by ID
                const parts = latest.date.match(/(\d{4}).*?(\d{1,2})/);
                if (parts) {
                    this.setData({
                        currentYear: parseInt(parts[1]),
                        currentMonth: parseInt(parts[2])
                    });
                }
            }

            // Build Month List for Picker
            const grouped = {};
            cards.forEach(card => {
                const parts = card.date.match(/(\d{4}).*?(\d{1,2})/);
                if (parts) {
                    const key = `${parts[1]}年 ${parts[2]}月`;
                    if (!grouped[key]) {
                        grouped[key] = card.id; // Mark the first card of the month (Newest) as anchor
                    }
                }
            });

            // Sort desc (Newest months first: 2026年 1月 -> 2025年 12月)
            const options = Object.keys(grouped).sort((a, b) => {
                const [y1, m1] = a.match(/\d+/g).map(Number);
                const [y2, m2] = b.match(/\d+/g).map(Number);
                if (y1 !== y2) return y2 - y1;
                return m2 - m1;
            });

            this.setData({
                monthOptions: options,
                monthMap: grouped
            });
        });
    },

    toggleFavorites: function () {
        this.setData({
            showFavoritesOnly: !this.data.showFavoritesOnly
        }, () => {
            this.layoutImages();
        });
    },

    layoutImages: function () {
        const { allCards, showFavoritesOnly } = this.data;
        let cards = allCards;

        if (showFavoritesOnly) {
            cards = allCards.filter(card => card.favorite);
        }

        let left = [];
        let right = [];

        // Reset columns before refilling to simulate fresh layout
        // In real masonry, you might append, but here we rebuild

        cards.forEach((item, index) => {
            if (index % 2 === 0) {
                left.push(item);
            } else {
                right.push(item);
            }
        });

        this.setData({
            leftCol: left,
            rightCol: right,
            totalCards: cards.length
        });
    },

    bindDateChange: function (e) {
        const selectedIndex = e.detail.value;
        const selectedMonth = this.data.monthOptions[selectedIndex];

        // Find target card ID
        const targetId = this.data.monthMap[selectedMonth];

        if (targetId) {
            this.setData({
                scrollIntoViewId: `card-${targetId}`,
                // Optimistically update header
                currentYear: parseInt(selectedMonth.split('年')[0]),
                currentMonth: parseInt(selectedMonth.match(/(\d+)月/)[1])
            });

            wx.showToast({ title: `已跳转: ${selectedMonth}`, icon: 'none' });
        }
    },

    onScroll: function (e) {
        // Throttle check
        const now = Date.now();
        if (this.lastScrollTime && now - this.lastScrollTime < 200) return;
        this.lastScrollTime = now;

        // Find visible items
        // Since it's a waterfall, checking the bounding client rect of items relative to viewport
        const query = this.createSelectorQuery();
        query.selectAll('.gallery-item').boundingClientRect((rects) => {
            if (!rects || rects.length === 0) return;

            // Find the first item that has its top < 200 (roughly inside top area or just scrolled past)
            // Ideally, we want the item currently at the top of the scroll view.

            // The items are mapped from `leftCol` and `rightCol`. 
            // `rects` will be in DOM order. 
            // In WXML, `leftCol` items come first, then `rightCol`. This makes finding "top-most" visually tricky by index.
            // But we can sort rects by `top` value.

            const sortedRects = rects.sort((a, b) => a.top - b.top);

            // Find the first visible one (top > 0 or slightly adjusted for header)
            // Header is roughly 64px + 60px... 
            // Just picking the one closest to 0

            const visibleItem = sortedRects.find(r => r.top > 0) || sortedRects[0];

            if (visibleItem) {
                // Find matching card data
                const card = this.data.allCards.find(c => c.id == visibleItem.dataset.id);
                if (card) {
                    const parts = card.date.match(/(\d{4}).*?(\d{1,2})/);
                    if (parts) {
                        const y = parseInt(parts[1]);
                        const m = parseInt(parts[2]);

                        if (y !== this.data.currentYear || m !== this.data.currentMonth) {
                            this.setData({
                                currentYear: y,
                                currentMonth: m
                            });
                        }
                    }
                }
            }
        }).exec();
    },

    onCardTap: function (e) {
        const id = e.currentTarget.dataset.id;

        wx.navigateTo({
            url: `/pages/detail/index?id=${id}&isLatest=false`
        });
    }
})
