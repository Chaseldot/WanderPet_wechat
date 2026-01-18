const app = getApp();
const db = wx.cloud.database();

Page({
    data: {
        navBarHeight: 44,
        statusBarHeight: 20,
        currentYear: new Date().getFullYear(),
        currentMonth: new Date().getMonth() + 1,
        totalCards: 0,

        allCards: [],

        // Render Columns
        leftCol: [],
        rightCol: [],
        showFavoritesOnly: false,
        filterCity: null,
        scrollTop: 0,
        scrollIntoViewId: '',
        monthOptions: [],
        monthMap: {},
        page: 0,
        hasMore: true,
        isLoadingMore: false
    },

    onLoad: function (options) {
        let systemInfo;
        try {
            systemInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        } catch (e) {
            // Fallback for very old libs
            systemInfo = { statusBarHeight: 20 };
        }

        this.setData({
            statusBarHeight: systemInfo.statusBarHeight || 20
        });

        // Check for city filter
        if (options && options.city) {
            this.setData({
                filterCity: options.city
            });
            wx.setNavigationBarTitle({ title: options.city });
        }

        this.loadData(true);
    },

    onShow: function () {
        // Refresh when entering the page to ensure data consistency
        if (this.data.allCards.length === 0) {
            this.loadData(true);
        }
    },

    loadData: async function (reset = false) {
        if (this.data.isLoadingMore) return;
        if (!reset && !this.data.hasMore) return;

        if (reset) {
            this.setData({
                page: 0,
                hasMore: true
                // Do NOT clear allCards here to avoid flickering blank screen
            });
            // Use 'refreshing' instead of blocking loading if possible, but showLoading is fine for initial
            if (this.data.allCards.length === 0) {
                wx.showLoading({ title: '加载中...' });
            }
        } else {
            this.setData({ isLoadingMore: true });
        }

        try {
            const pageSize = 20;
            const skip = this.data.page * pageSize;

            const res = await db.collection('postcards')
                .where({
                    _openid: app.globalData.openid,
                    isReady: true
                })
                .orderBy('receivedTime', 'desc')
                .skip(skip)
                .limit(pageSize)
                .get();

            let newCards = res.data;
            const isEnd = newCards.length < pageSize;

            // --- H5 Compatibility: Image URL Conversion ---
            // If we are in H5 or if images are stored with PRIVATE ACL, we need temp URLs
            const cloudFileIDs = newCards
                .map(c => c.imageUrl)
                .filter(url => url && url.startsWith('cloud://'));

            if (cloudFileIDs.length > 0) {
                try {
                    const urlRes = await wx.cloud.getTempFileURL({
                        fileList: cloudFileIDs
                    });
                    const urlMap = {};
                    urlRes.fileList.forEach(item => {
                        if (item.status === 0) {
                            urlMap[item.fileID] = item.tempFileURL;
                        }
                    });

                    newCards = newCards.map(c => {
                        if (c.imageUrl && urlMap[c.imageUrl]) {
                            return { ...c, imageUrl: urlMap[c.imageUrl] };
                        }
                        return c;
                    });
                } catch (urlErr) {
                    console.error('[Gallery] URL conversion failed', urlErr);
                }
            }

            // Map keys
            newCards = newCards.map(c => ({
                ...c,
                id: c._id
            }));

            // Filter if needed
            if (this.data.filterCity) {
                newCards = newCards.filter(c => c.location && c.location.includes(this.data.filterCity));
            }

            // Update List
            const currentCards = reset ? [] : this.data.allCards;
            const updatedList = currentCards.concat(newCards);

            this.setData({
                allCards: updatedList,
                page: this.data.page + 1,
                hasMore: !isEnd,
                isLoadingMore: false
            }, () => {
                this.layoutImages();
                this.updateHeaderAndMonthPicker(updatedList);
            });

        } catch (err) {
            console.error('[Gallery] loadData failed', err);
            wx.showToast({ title: '加载失败', icon: 'none' });
            this.setData({ isLoadingMore: false });
        } finally {
            if (reset) wx.hideLoading();
        }
    },

    // Helper extracted to keep loadData clean
    updateHeaderAndMonthPicker: function (cards) {
        // Sync Header Date with the Latest Card (Top of List)
        if (cards.length > 0) {
            const latest = cards[0];
            if (latest.date) {
                const parts = latest.date.match(/(\d{4}).*?(\d{1,2})/);
                if (parts) {
                    this.setData({
                        currentYear: parseInt(parts[1]),
                        currentMonth: parseInt(parts[2])
                    });
                }
            }
        }

        // Build Month List for Picker (Rebuild from full list needed)
        const grouped = {};
        cards.forEach(card => {
            if (!card.date) return;
            const parts = card.date.match(/(\d{4}).*?(\d{1,2})/);
            if (parts) {
                const key = `${parts[1]}年 ${parts[2]}月`;
                if (!grouped[key]) {
                    grouped[key] = card.id;
                }
            }
        });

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
    },

    onPullDownRefresh: function () {
        this.loadData(true).then(() => {
            wx.stopPullDownRefresh();
        });
    },

    onReachBottom: function () {
        if (this.data.hasMore && !this.data.isLoadingMore) {
            this.loadData(false);
        }
    },

    onTabItemTap: function (item) {
        // User Request: Disable automatic refresh on tab tap
        // this.loadData(true);
    },

    loadLatest: function () {
        console.log('[Gallery] loadLatest triggered by global update');
        this.loadData(true);
    }
})
