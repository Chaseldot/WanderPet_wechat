import { mockService } from '../../services/mockData';

const app = getApp();

Page({
    data: {
        navBarHeight: 44,
        statusBarHeight: 20,
        footprints: [],
        petName: '咪咪' // Default or fetch from profile
    },

    onLoad: function () {
        const systemInfo = wx.getSystemInfoSync();
        this.setData({
            statusBarHeight: systemInfo.statusBarHeight
        });

        this.loadData();
    },

    onShow: function () {
        this.loadData();
    },

    loadData: function () {
        const data = mockService.getFootprints();
        // optionally fetch petName from mockService if available
        this.setData({ footprints: data });
    },

    onCityTap: function (e) {
        const city = e.currentTarget.dataset.city;
        wx.navigateTo({
            url: `/pages/city_memories/index?city=${city}`
        });
    }
})
