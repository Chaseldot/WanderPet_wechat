const util = require('../../utils/util');

const app = getApp();
const db = wx.cloud.database();

Page({
    data: {
        isLoading: true, // Init state
        greeting: '早上好',
        greetingEmoji: '🌸',
        petStatus: null, // Start null to avoid flashing stale defaults
        latestPostcard: null,
        statusBarHeight: 0,
        navBarHeight: 44,
        newCard: null
    },

    onLoad: async function (options) {
        // --- 核心：账户初始化流程 ---
        const systemInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        this.setData({
            statusBarHeight: systemInfo.statusBarHeight || 20,
            navBarHeight: 44
        });

        this.updateGreeting();

        try {
            // Wait for App to finish login/check logic
            const loginRes = await app.waitOnLogin();

            // If new user, app.js will reLaunch. We can stop here or show loading.
            if (loginRes.isNew) return;

            // Existing user: now safe to fetch status
            await this.refreshStatus();

            this.setData({ isLoading: false });

        } catch (err) {
            console.error('[Home] Init failed', err);
            // Fallback: try to load anyway or show error
            this.setData({ isLoading: false });
        }
    },

    onShow: function () {
        this.updateGreeting();
        this.refreshStatus();
    },

    onHide: function () {
    },

    // 替代 getPetState
    refreshStatus: async function (newState) {
        try {
            const status = newState || (await wx.cloud.callFunction({ name: 'getPetState' })).result;
            console.log('[Home] Refresh Status:', status);

            if (!status || status.state === 'ERROR') {
                console.error('Failed to get pet status');
                return;
            }

            // Transform Backend State to Frontend Prop
            // Backend returns: { state, desc, locationName, icon, text, color, virtualTime, latestPostcard }

            const currentData = this.data.petStatus || {};
            let content = currentData.content;
            const hasStateChanged = (status.state !== currentData.state);
            const hasLocationChanged = (status.locationName !== currentData.location);

            // If first load or state changed, refresh the main text
            if (!content || hasStateChanged || hasLocationChanged) {
                content = status.text || status.desc;
            }

            const petName = status.petName || '咪咪';
            const avatarUrl = status.avatarUrl || '';

            this.setData({
                petStatus: {
                    name: petName,
                    location: status.locationName || status.location,
                    content: content,
                    statusName: status.desc,
                    state: status.state,
                    icon: status.icon,
                    color: status.color || '#4A90E2',
                    avatarUrl: avatarUrl,
                    virtualTime: status.virtualTime
                }
            });

            // --- Core Postcard Sync Logic ---
            if (status.latestPostcard) {
                let card = status.latestPostcard;

                // --- H5 Compatibility: Image URL Conversion ---
                if (card.imageUrl && card.imageUrl.startsWith('cloud://')) {
                    try {
                        const urlRes = await wx.cloud.getTempFileURL({
                            fileList: [card.imageUrl]
                        });
                        if (urlRes.fileList && urlRes.fileList[0] && urlRes.fileList[0].status === 0) {
                            card.imageUrl = urlRes.fileList[0].tempFileURL;
                        }
                    } catch (urlErr) {
                        console.error('[Home] URL conversion failed', urlErr);
                    }
                }

                // Just update silent, DebugPanel will handle popup
                this.setData({ latestPostcard: card }, () => {
                    this.updateTimeDisplay(status.virtualTime);
                });
            } else {
                // FALLBACK: Use Avatar as "Initial Postcard"
                if (avatarUrl) {
                    this.setData({
                        latestPostcard: {
                            isPlaceholder: true, // Mark as placeholder
                            imageUrl: avatarUrl,
                            title: '初次见面',
                            summary: `${petName} 正在整理背包，准备出发探索世界...`,
                            location: '温暖的家',
                            date: util.formatTime(new Date())
                        }
                    });
                } else {
                    this.setData({ latestPostcard: null });
                }
            }

        } catch (err) {
            console.error('[Home] refreshStatus failed', err);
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

    // Helper to refresh just the time string
    updateTimeDisplay: function (virtualNow) {
        const card = this.data.latestPostcard;
        if (!card) return;

        const now = virtualNow || (this.data.petStatus && this.data.petStatus.virtualTime) || Date.now();

        // Determine Timestamp: Prioritize receivedTime for "time ago" display
        // createTime is when pet sent it, receivedTime is when user opened it
        let timestamp = card.receivedTime || card.createTime || card.triggerTime;
        let timeDisplay = '';

        if (timestamp) {
            const dateObj = (timestamp instanceof Date) ? timestamp : new Date(timestamp);
            const friendly = util.getFriendlyTime(dateObj, now);
            if (friendly) {
                timeDisplay = `${friendly} 寄来`;
            } else {
                timeDisplay = '刚刚 寄来';
            }
        } else if (card.date) {
            timeDisplay = `${card.date} 寄来`;
        } else {
            timeDisplay = '刚刚 寄来';
        }

        if (this.data.latestPostcard.timeDisplay !== timeDisplay) {
            this.setData({
                ['latestPostcard.timeDisplay']: timeDisplay
            });
        }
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
                url: `/pages/detail/index?id=${this.data.latestPostcard._id}&isLatest=true` // Use _id
            });
        }
    },

    // Debug Handlers
    onTestNewCard: function () {
        wx.showLoading({ title: '时空穿梭...' });
        // Call Cloud Function directly
        wx.cloud.callFunction({
            name: 'triggerNextPostcard',
            success: (res) => {
                wx.hideLoading();
                const result = res.result;
                if (result && result.postcardId) {
                    wx.showToast({ title: '收到新信!', icon: 'success' });
                    // Debug Panel will handle the popup check
                    setTimeout(() => { this.refreshStatus(); }, 4000);
                } else {
                    wx.showToast({ title: '暂无新信', icon: 'none' });
                }
            },
            fail: (err) => {
                wx.hideLoading();
                console.error('Trigger failed', err);
                wx.showToast({ title: '发送失败', icon: 'error' });
            }
        });
    },

    onResetData: function () {
        wx.showModal({
            title: '重置数据',
            content: '确定要清空所有记录并恢复初始状态吗？',
            success: (res) => {
                if (res.confirm) {
                    wx.showLoading({ title: '重置中...' });
                    wx.cloud.callFunction({
                        name: 'resetUserData',
                        success: () => {
                            wx.hideLoading();
                            wx.showToast({ title: '已重置', icon: 'success' });
                            this.refreshStatus();
                        },
                        fail: () => {
                            wx.hideLoading();
                            wx.showToast({ title: '重置失败', icon: 'error' });
                        }
                    });
                }
            }
        });
    },

    onPullDownRefresh: function () {
        this.refreshStatus().then(() => {
            wx.stopPullDownRefresh();
        });
    },

    onTabItemTap: function (item) {
        this.refreshStatus();
    }
})
