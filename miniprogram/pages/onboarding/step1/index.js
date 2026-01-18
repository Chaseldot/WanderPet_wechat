// pages/onboarding/step1/index.js
const app = getApp();

Page({
  data: {
    avatarUrl: ''
  },

  onChooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        this.setData({
          avatarUrl: tempFilePath
        });
      }
    });
  },

  onNext() {
    if (!this.data.avatarUrl) return;

    // Save temporary data to global for next steps
    app.globalData.tempOnboarding = {
      avatarUrl: this.data.avatarUrl
    };

    wx.navigateTo({
      url: '/pages/onboarding/step2/index'
    });
  }
})