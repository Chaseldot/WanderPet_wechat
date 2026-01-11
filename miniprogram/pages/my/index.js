import { mockService } from '../../services/mockData';

const app = getApp();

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
            { id: 'settings', icon: '⚙️', title: '设置' },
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

    loadProfile: function () {
        // 1. Calculate Stats
        const allCards = mockService.getAllPostcards();

        // Cities count (Unique locations)
        const uniqueCities = new Set(allCards.map(c => c.location).filter(Boolean));

        // Days (From actual Departure Day)
        const departureDay = mockService.getDepartureDay();
        const startStr = departureDay ? (departureDay.fullDate || departureDay.dateStr) : '2025-01-01';
        const start = new Date(startStr);
        const now = new Date();
        start.setHours(0, 0, 0, 0);
        now.setHours(0, 0, 0, 0);

        let diffDays = 0;
        if (now >= start) {
            const diffTime = Math.abs(now - start);
            diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        }

        this.setData({
            stats: {
                days: diffDays,
                cities: uniqueCities.size,
                photos: allCards.length
            }
        });
    },

    onMenuTap: function (e) {
        const id = e.currentTarget.dataset.id;
        if (id === 'debug') {
            wx.showModal({
                title: '调试模式',
                content: '是否重置所有数据？',
                success: (res) => {
                    if (res.confirm) {
                        mockService.resetData();
                        wx.reLaunch({ url: '/pages/home/index' });
                    }
                }
            });
        } else {
            wx.showToast({ title: '功能开发中', icon: 'none' });
        }
    }
})
