import { mockService } from '../../services/mockData';
const util = require('../../utils/util');

const app = getApp();

Page({
    data: {
        greeting: '早上好',
        greetingEmoji: '🌸',
        petStatus: {
            name: '咪咪',
            location: '日本 · 京都',
            desc: '正在清水寺附近闲逛...',
            avatarUrl: ''
        },
        latestPostcard: null,
        statusBarHeight: 0,
        navBarHeight: 44
    },

    onLoad: function (options) {
        const systemInfo = wx.getSystemInfoSync();
        this.setData({
            statusBarHeight: systemInfo.statusBarHeight,
            navBarHeight: 44
        });

        this.updateGreeting();
        this.refreshStatus(); // Initial Load
        this.loadLatest();
    },

    onShow: function () {
        this.updateGreeting();
        this.loadLatest();
        this.refreshStatus();

        // Start Heartbeat (Real-time Status Update)
        if (this.statusTimer) clearInterval(this.statusTimer);
        this.statusTimer = setInterval(() => {
            this.refreshStatus();
        }, 10000); // 10s update
    },

    onHide: function () {
        if (this.statusTimer) clearInterval(this.statusTimer);
    },

    refreshStatus: function () {
        const status = mockService.getPetStatus();
        console.log('Pet Status:', status);

        const currentData = this.data.petStatus || {};

        // Intelligent Update
        let content = currentData.content;
        const hasStateChanged = (status.state !== currentData.state);
        const hasLocationChanged = (status.location !== currentData.location);

        // If first load or state changed, refresh the main text
        // Note: status.desc is now the Full Status Name (e.g. "探索中"). 
        if (!content || hasStateChanged || hasLocationChanged) {
            content = status.text || status.desc;
        }

        this.setData({
            petStatus: {
                name: '咪咪',
                location: status.location,
                content: content,
                statusName: status.desc, // Trust the config: "探索中", "打盹中" etc.
                state: status.state,
                icon: status.icon,
                color: status.color || '#4A90E2',
                avatarUrl: ''
            }
        });

        // Check for new incoming mail
        if (this.data.latestPostcard && this.data.latestPostcard.id !== (mockService.getLatestPostcard() || {}).id) {
            this.loadLatest();
        }
    },

    updateGreeting: function () {
        const hour = new Date().getHours();
        let greeting = '你好';
        let emoji = '✨';

        if (hour >= 5 && hour < 12) {
            greeting = '早上好';
            emoji = '🌸';
        } else if (hour >= 12 && hour < 14) {
            greeting = '中午好';
            emoji = '☀️';
        } else if (hour >= 14 && hour < 19) {
            greeting = '下午好';
            emoji = '☕';
        } else if (hour >= 19 && hour < 23) {
            greeting = '晚上好';
            emoji = '🌙';
        } else {
            greeting = '夜深了';
            emoji = '💤';
        }

        this.setData({
            greeting,
            greetingEmoji: emoji
        });
    },

    loadLatest: function () {
        // Get the latest card dynamically
        const card = mockService.getLatestPostcard();

        if (card) {
            let timeDisplay = '';
            // card.createTime is now a timestamp Number (e.g. 173...)
            if (card.createTime) {
                const friendly = util.getFriendlyTime(new Date(card.createTime));
                if (friendly.includes('前') || friendly === '刚刚') {
                    timeDisplay = `${friendly} 寄来`;
                } else {
                    // Split Location for shorter display?
                    timeDisplay = `${friendly} 寄来`;
                }
            } else {
                timeDisplay = `${card.date} 寄来`;
            }
            card.timeDisplay = timeDisplay;
        }

        this.setData({ latestPostcard: card || null });
    },

    onCardPreview: function (e) {
        const imageUrl = e.detail.imageUrl;
        if (imageUrl) {
            util.previewLocalImage(imageUrl);
        }
    },

    onCardDetail: function (e) {
        if (this.data.latestPostcard) {
            wx.navigateTo({
                url: `/pages/detail/index?id=${this.data.latestPostcard.id}&isLatest=true`
            });
        }
    },

    // Debug Handlers
    onTestNewCard: function () {
        wx.showLoading({ title: '时空穿梭...' });
        setTimeout(() => {
            wx.hideLoading();
            // Force generate next card
            const newCard = mockService.addNextPostcard();
            if (newCard) {
                this.loadLatest();
                wx.showToast({ title: '收到新信!', icon: 'success' });
            } else {
                wx.showToast({ title: '暂无新信', icon: 'none' });
            }
        }, 500);
    },

    onResetData: function () {
        wx.showModal({
            title: '重置数据',
            content: '确定要清空所有记录并恢复初始状态吗？',
            success: (res) => {
                if (res.confirm) {
                    mockService.resetData();
                    this.refreshStatus();
                    this.loadLatest();
                    wx.showToast({ title: '已重置', icon: 'success' });
                }
            }
        });
    }
})
