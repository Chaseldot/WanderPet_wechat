// components/debug-panel/index.js
import { mockService } from '../../services/mockData';

Component({
    properties: {},

    data: {
        x: 300,
        y: 500,
        showLetterModal: false,
        newCard: null
    },

    lifetimes: {
        attached() {
            const app = getApp();
            if (app.globalData.debugPosition) {
                this.setData(app.globalData.debugPosition);
            }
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

        onAddCard() {
            wx.showLoading({ title: '收信中...' });

            // Add card via service
            const newCard = mockService.addNextPostcard();

            setTimeout(() => {
                wx.hideLoading();

                if (!newCard) {
                    wx.showToast({ title: '旅程暂时结束啦', icon: 'none' });
                    return;
                }

                // Show Notification Modal
                this.setData({
                    newCard: newCard,
                    showLetterModal: true
                });

                // Refresh Current Page (in bg)
                this.refreshCurrentPage();

            }, 500);
        },

        onViewLetter() {
            const cardId = this.data.newCard.id;
            this.setData({ showLetterModal: false });

            wx.navigateTo({
                url: `/pages/detail/index?id=${cardId}&isLatest=true`
            });
        },

        onCloseModal() {
            this.setData({ showLetterModal: false });
        },

        onReset() {
            wx.showModal({
                title: '重置数据',
                content: '回到“刚注册”的初始状态？',
                success: (res) => {
                    if (res.confirm) {
                        mockService.resetData();
                        this.refreshCurrentPage();
                        wx.showToast({ title: '已恢复初始状态', icon: 'none' });
                    }
                }
            });
        },

        refreshCurrentPage() {
            const pages = getCurrentPages();
            const currentPage = pages[pages.length - 1];

            // Try common refresh methods
            if (currentPage) {
                if (currentPage.loadLatest) currentPage.loadLatest(); // Home
                if (currentPage.loadData) currentPage.loadData();     // Gallery, Footprints
                if (currentPage.loadPostcards && currentPage.data.city) currentPage.loadPostcards(currentPage.data.city); // City Memories
            }
        }
    }
})
