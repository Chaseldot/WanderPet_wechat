const app = getApp();
const db = wx.cloud.database();



Page({
    data: {
        userInfo: null,
        stats: {
            days: 0,
            cities: 0,
            photos: 0
        },
        navHeight: 0, // Added for dynamic spacing
        menuItems: [
            { id: 'about', icon: 'ℹ️', title: '关于 WanderPet' },
            { id: 'debug', icon: '🛠', title: '调试模式' }
        ]
    },

    onLoad: function () {
        // Calculate nav height for padding
        const sys = wx.getSystemInfoSync();
        this.setData({
            navHeight: sys.statusBarHeight + 44
        });
    },

    onShow: function () {
        this.loadProfile();
    },

    loadProfile: async function () {
        // 1. Calculate Stats
        try {
            // 1. All Postcards for count & locations (Filter by user)
            const resCards = await db.collection('postcards')
                .where({
                    _openid: app.globalData.openid,
                    isReady: true
                })
                .limit(100) // Increase limit or loop for true count
                .get();
            const allCards = resCards.data;

            // 2. Important Days for Departure (Use WHERE query)
            const userQuery = await db.collection('users').where({ _openid: app.globalData.openid }).get();
            if (!userQuery.data || userQuery.data.length === 0) return;
            const userData = userQuery.data[0];

            // Cities count (Unique locations)
            const uniqueCities = new Set(allCards.map(c => c.location).filter(Boolean));

            // Days (From actual Departure Day)
            // Use Virtual Time for consistency with Home/Memorial
            const start = new Date(userData.startTime || Date.now());
            const now = new Date(Date.now() + (userData.timeOffset || 0));

            start.setHours(0, 0, 0, 0);
            now.setHours(0, 0, 0, 0);

            let diffDays = 0;
            if (now >= start) {
                const diffTime = Math.abs(now - start);
                diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // "Day X"
            }

            this.setData({
                stats: {
                    days: diffDays,
                    cities: uniqueCities.size,
                    photos: allCards.length
                }
            });
        } catch (err) {
            console.error('[My] loadProfile failed', err);
        }
    },

    onMenuTap: function (e) {
        const id = e.currentTarget.dataset.id;
        if (id === 'debug') {
            wx.showModal({
                title: '调试模式',
                content: '是否重置所有数据？',
                success: (res) => {
                    if (res.confirm) {
                        wx.showLoading({ title: '重置中...' });
                        wx.cloud.callFunction({
                            name: 'resetUserData',
                            data: { mode: 'initial' },
                            success: () => {
                                wx.hideLoading();
                                wx.reLaunch({ url: '/pages/home/index' });
                            },
                            fail: () => {
                                wx.hideLoading();
                                wx.showToast({ title: '重置失败', icon: 'error' });
                            }
                        });
                    }
                }
            });
        } else {
            wx.showToast({ title: '功能开发中', icon: 'none' });
        }
    },

    onDeleteAccount: function () {
        wx.showModal({
            title: '危险操作',
            content: '确定要删除账号吗？所有数据将永久丢失，且无法恢复。',
            confirmText: '彻底删除',
            confirmColor: '#FF0000',
            success: (mRes) => {
                if (mRes.confirm) {
                    wx.showLoading({ title: '删除中...' });
                    wx.cloud.callFunction({
                        name: 'resetUserData',
                        data: { mode: 'delete' },
                        success: () => {
                            wx.hideLoading();
                            // Clear any local storage/global data if needed
                            app.globalData.userInfo = null;
                            app.globalData.openid = null;
                            wx.reLaunch({ url: '/pages/onboarding/step1/index' });
                        },
                        fail: (err) => {
                            console.error(err);
                            wx.hideLoading();
                            wx.showToast({ title: '删除失败', icon: 'none' });
                        }
                    });
                }
            }
        });
    },

    onPullDownRefresh: function () {
        this.loadProfile().then(() => {
            wx.stopPullDownRefresh();
        });
    },

    onTabItemTap: function (item) {
        // User Request: Disable automatic refresh
        // this.loadProfile();
    },

    loadLatest: function () {
        console.log('[My] loadLatest triggered');
        this.loadProfile();
    }
})
