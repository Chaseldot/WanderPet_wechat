// app.js
App({
  onLaunch: function () {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: 'wanderpet-4gcsg6tbc44278c9', // Hardcoded for now as per previous config
        traceUser: true,
      });
    }

    this.globalData = {
      userInfo: null,
      openid: null,
      petInfo: null,
      debugPosition: { x: 300, y: 500 }
    };

    // Auto-login on launch
    this.loginPromise = new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'login',
        data: {},
        success: res => {
          if (res.result) {
            if (res.result.isNew) {
              this.globalData.openid = res.result.openid;
              console.log('[App] New user detected, redirecting to onboarding...');
              wx.reLaunch({
                url: '/pages/onboarding/step1/index'
              });
              resolve({ isNew: true });
            } else if (res.result.openid) {
              this.globalData.openid = res.result.openid;
              this.globalData.userInfo = res.result.user;
              console.log('[App] Login success:', this.globalData.openid);
              resolve({ isNew: false, openid: res.result.openid });
            } else {
              // Fallback structure
              resolve(res.result);
            }
          } else {
            reject(new Error('No result from login'));
          }
        },
        fail: err => {
          console.error('[App] Login failed:', err);
          reject(err);
        }
      });
    });
  },

  waitOnLogin: function () {
    // If we already have userInfo (e.g. from registration), we rely on that
    if (this.globalData.userInfo) {
      return Promise.resolve({ isNew: false, user: this.globalData.userInfo });
    }
    return this.loginPromise;
  },

  markRegistrationComplete: function (user) {
    this.globalData.userInfo = user;
  }
});
