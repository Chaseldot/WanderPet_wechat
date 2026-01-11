// components/navigation-bar/index.js
const app = getApp();

Component({
    properties: {
        title: {
            type: String,
            value: ''
        },
        background: {
            type: String,
            value: 'transparent' // Default to transparent as before
        }
    },

    data: {
        statusBarHeight: 20,
        navBarHeight: 44
    },

    lifetimes: {
        attached() {
            const systemInfo = wx.getSystemInfoSync();
            this.setData({
                statusBarHeight: systemInfo.statusBarHeight
            });
        }
    }
})
