// components/debug-panel/index.js
const app = getApp();

Component({
    properties: {},

    data: {
        x: 300,
        y: 500,
        debugTime: {
            day: 1,
            timeStr: 'Loading...'
        },
        isLoading: false,
        showLetterModal: false,
        newCard: null,
        isVisible: true // Assume visible initially for attached
    },

    lifetimes: {
        attached() {
            const app = getApp();
            if (app.globalData.debugPosition) {
                this.setData(app.globalData.debugPosition);
            }
            // 初始化：校准并启动时钟
            this.calibrateTime();

            // Fix: Start monitor immediately if attached to a visible page
            // (fixes issue where dynamic wx:if rendering misses pageLifetimes.show)
            this.startClock();
            this.startGlobalMonitor();
        },
        detached() {
            this.stopClock();
            if (this.monitorTimer) clearInterval(this.monitorTimer);
        }
    },

    pageLifetimes: {
        show() {
            this.setData({ isVisible: true });
            // Ensure running if coming back from background
            this.startClock();
            this.startGlobalMonitor();
        },
        hide() {
            this.setData({ isVisible: false });
            this.stopClock();
            if (this.monitorTimer) clearInterval(this.monitorTimer);
        }
    },

    methods: {
        onChange(e) {
            this.currentPos = e.detail;
        },

        onTouchEnd() {
            if (this.currentPos) {
                const app = getApp();
                app.globalData.debugPosition = { x: this.currentPos.x, y: this.currentPos.y };
            }
        },

        // --- Time Travel ---
        async onTimeJump(e) {
            if (this.data.isLoading) return;

            const hours = parseInt(e.currentTarget.dataset.hours);
            this.setData({ isLoading: true });
            wx.showLoading({ title: '时空穿越中...', mask: true });

            try {
                // 1. 仅调用云函数更新数据库
                // 1. 仅调用云函数更新数据库
                // Assume cloud function 'addTimeOffset' exists
                await wx.cloud.callFunction({
                    name: 'updateTimeOffset',
                    data: { addHours: hours }
                });
                const success = true;

                if (success) {
                    // 2. 立即拉取最新的状态（包含最新的 virtualTime）
                    // 2. 立即拉取最新的状态（包含最新的 virtualTime）
                    try {
                        const res = await wx.cloud.callFunction({ name: 'getPetState' });
                        const newState = res.result;
                        if (newState && newState.virtualTime) {
                            // 3. 使用新数据校准
                            this.calibrateTime(newState.virtualTime, newState.dayIndex);
                            // 4. 刷新可能的页面状态 (传入最新状态以避免重复请求)
                            this.refreshCurrentPage(newState, true);
                        }
                        wx.hideLoading();
                        wx.showToast({ title: `已快进 ${hours}h`, icon: 'success' });
                    } catch (fetchErr) {
                        console.error('Fetch new state failed', fetchErr);
                        wx.hideLoading();
                        wx.showToast({ title: '同步失败', icon: 'none' });
                    }
                } else {
                    wx.hideLoading();
                    wx.showToast({ title: '穿越失败', icon: 'none' });
                }
            } catch (err) {
                console.error('Time jump error', err);
                wx.hideLoading();
                wx.showToast({ title: '时空混乱', icon: 'none' });
            } finally {
                this.setData({ isLoading: false });
            }
        },

        // --- 收信 (Remote Control) ---
        async onAddCard() {
            if (this.data.isLoading) return;

            this.setData({ isLoading: true });
            wx.showLoading({ title: '请求发送中', mask: true });

            try {
                // Just trigger, don't wait for ready
                // Just trigger, don't wait for ready
                await wx.cloud.callFunction({ name: 'triggerNextPostcard' });
                wx.hideLoading();
                wx.showToast({ title: '已请求，请稍候', icon: 'success' });

                // 智能等待：4秒后检查一次，抓取AIGC生成结果
                setTimeout(() => {
                    this.checkGlobalStatus();
                }, 4000);
            } catch (err) {
                console.error('[DebugPanel] Trigger Error', err);
                wx.hideLoading();
                wx.showToast({ title: '请求失败', icon: 'none' });
            } finally {
                this.setData({ isLoading: false });
            }
        },

        // --- 重置 ---
        onReset() {
            wx.showModal({
                title: '重置数据',
                content: '回到“刚注册”的初始状态？',
                success: async (res) => {
                    if (res.confirm) {
                        try {
                            await wx.cloud.callFunction({
                                name: 'resetUserData',
                                data: { mode: 'initial' }
                            });

                            const pages = getCurrentPages();
                            const currentPage = pages[pages.length - 1];
                            if (currentPage && currentPage.route.includes('pages/detail/index')) {
                                wx.navigateBack();
                            } else {
                                this.refreshCurrentPage();
                            }

                            wx.showToast({ title: '已恢复初始状态', icon: 'none' });
                            // 重置后强制校准
                            this.calibrateTime();
                        } catch (err) {
                            console.error('Reset failed:', err);
                            wx.showToast({ title: '重置失败，请查看控制台', icon: 'none' });
                            this.calibrateTime();
                        }
                    }
                }
            });
        },

        // --- Helper: Refresh Page Content ---
        refreshCurrentPage(newState, forceRefresh = false) {
            const pages = getCurrentPages();
            const currentPage = pages[pages.length - 1];

            if (!currentPage) return;

            // 1. Status Sync: Always update if page supports it (e.g., Home)
            if (currentPage.refreshStatus) {
                currentPage.refreshStatus(newState);
            }

            // 2. Data Reload: Only if forced (e.g., time travel or new letter detected)
            if (forceRefresh && currentPage.loadLatest) {
                currentPage.loadLatest();
            }
        },

        // --- Clock Logic ---
        startClock() {
            this.stopClock();
            // 每 1000ms 自增一次界面显示，不请求后端
            this.timer = setInterval(() => {
                this.tick();
            }, 1000);
        },

        stopClock() {
            if (this.timer) {
                clearInterval(this.timer);
                this.timer = null;
            }
        },

        // 从 Service 或参数获取最新时间，作为基准
        calibrateTime(virtualTimeMs, dayIndex) {
            // 如果没传参，尝试从 Service 缓存拿
            if (!virtualTimeMs) {
                // Try to get from globalData if available (set by home)
                const app = getApp();
                const status = app.globalData.petInfo; // Needs to be synced!

                // Fallback:
                if (status && status.virtualTime) {
                    if (typeof status.virtualTime === 'number') {
                        virtualTimeMs = status.virtualTime;
                    } else if (status.virtualTime instanceof Date) {
                        virtualTimeMs = status.virtualTime.getTime();
                    } else {
                        let timeStr = String(status.virtualTime).replace(/-/g, '/');
                        virtualTimeMs = new Date(timeStr).getTime();
                    }
                    dayIndex = status.dayIndex;
                } else {
                    virtualTimeMs = Date.now();
                    dayIndex = 1;
                }
            }

            if (isNaN(virtualTimeMs)) {
                virtualTimeMs = Date.now();
            }

            // 记录基准 (必须是数字)
            this.baseVirtualTime = Number(virtualTimeMs);
            this.baseSystemTime = Date.now();
            this.currentDayIndex = dayIndex;

            // 立即更新一次 UI
            this.updateTimeUI(this.baseVirtualTime);
        },

        tick() {
            if (!this.baseVirtualTime) return;
            const now = Date.now();
            const diff = now - this.baseSystemTime;
            const currentVirtualTime = this.baseVirtualTime + diff;
            this.updateTimeUI(currentVirtualTime);
        },

        updateTimeUI(ms) {
            const date = new Date(ms);
            // 简单版本：只显示小时分钟
            const h = date.getHours().toString().padStart(2, '0');
            const m = date.getMinutes().toString().padStart(2, '0');

            this.setData({
                debugTime: {
                    day: this.currentDayIndex || 1,
                    timeStr: `${h}:${m}`
                }
            });
        },

        // --- Global Notification ---
        startGlobalMonitor() {
            if (this.monitorTimer) clearInterval(this.monitorTimer);
            // Initial check
            this.checkGlobalStatus();
            // Poll every 10s
            this.monitorTimer = setInterval(() => {
                this.checkGlobalStatus();
            }, 10000);
        },

        async checkGlobalStatus() {
            if (!this.data.isVisible) return; // Don't check/consume events if hidden

            try {
                // Silent check
                const res = await wx.cloud.callFunction({ name: 'getPetState' });
                const status = res.result;

                if (!status) return;

                // 1. Always refresh current page UI if it supports it
                this.refreshCurrentPage(status);

                const lastKnownId = wx.getStorageSync('lastKnownPostcardId');
                const currentId = status.latestPostcard ? status.latestPostcard._id : null;

                if (currentId && currentId !== lastKnownId) {
                    console.log('[DebugPanel] Global New Card Detected!', currentId);
                    wx.setStorageSync('lastKnownPostcardId', currentId);

                    // Force extra refresh when new card detected to ensure background page is up-to-date
                    this.refreshCurrentPage(status, true);

                    this.setData({
                        showLetterModal: true,
                        newCard: status.latestPostcard
                    });
                }
            } catch (err) {
                // Ignore silent errors
            }
        },

        onViewLetter() {
            this.setData({ showLetterModal: false });
            if (this.data.newCard && this.data.newCard._id) {
                wx.navigateTo({
                    url: `/pages/detail/index?id=${this.data.newCard._id}&isLatest=true`
                });
            }
        },

        onCloseLetter() {
            this.setData({ showLetterModal: false });
        }
    }
});
