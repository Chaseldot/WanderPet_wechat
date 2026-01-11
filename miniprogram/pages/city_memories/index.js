import { mockService } from '../../services/mockData';

const app = getApp();
const util = require('../../utils/util');

Page({
    data: {
        navBarHeight: 44,
        cityName: '',
        memories: [],
        statusBarHeight: 20
    },

    onLoad: function (options) {
        const systemInfo = wx.getSystemInfoSync();
        this.setData({
            statusBarHeight: systemInfo.statusBarHeight,
            cityName: options.city || '未知城市'
        });

        this.loadMemories(options.city);
    },

    loadMemories: function (cityName) {
        // Fetch Collection Data (All potential events)
        const collection = mockService.getCityCollection(cityName);

        this.setData({
            cityName: cityName,
            memories: collection.items,
            stats: {
                current: collection.unlocked, // Index for swiper (optional) or just count
                unlockedCount: collection.unlocked,
                total: collection.total
            },
            currentSwiperIndex: 0,
            currentItem: collection.items[0] || {}
        });
    },

    onSwiperChange: function (e) {
        const index = e.detail.current;
        this.setData({
            currentSwiperIndex: index,
            currentItem: this.data.memories[index] || {}
        });
    },

    onCardPreview: function (e) {
        const item = e.currentTarget.dataset.item;
        if (!item.isUnlocked) {
            wx.showToast({ title: '这个故事还没解锁哦', icon: 'none' });
            return;
        }
        // Preview Cover Image
        const imageUrl = item.coverImage;
        if (imageUrl) {
            util.previewLocalImage(imageUrl);
        }
    },

    onDetailTap: function (e) {
        const item = e.currentTarget.dataset.item;
        if (!item.isUnlocked) return;

        const id = item.cardId;
        wx.navigateTo({
            url: `/pages/detail/index?id=${id}&isLatest=false`
        });
    },

    onShareAppMessage: function () {
        const { stats, cityName } = this.data;
        return {
            title: `我在${cityName}收集到了 ${stats.unlockedCount} 个回忆瞬间！`,
            path: `/pages/footprints/index` // Redirect to footprints mainly
        };
    },

    onBack: function () {
        wx.navigateBack();
    }
})
