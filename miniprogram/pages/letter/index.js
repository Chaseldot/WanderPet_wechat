const app = getApp();
const db = wx.cloud.database();



Page({
    data: {
        navbarHeight: 44,
        statusBarHeight: 20,
        content: '',

        // Context from prev page
        postcardId: null,
        targetName: '',
        postcardImage: ''
    },

    onLoad: function (options) {
        const systemInfo = wx.getSystemInfoSync();

        // Retrieve data passed from Detail page
        this.setData({
            statusBarHeight: systemInfo.statusBarHeight,
            postcardId: options.id,
            targetName: options.name || '旅行',
            postcardImage: decodeURIComponent(options.image || '')
        });
    },

    onBackTap: function () {
        wx.navigateBack();
    },

    onInput: function (e) {
        this.setData({
            content: e.detail.value
        });
    },

    onSend: async function () {
        if (this.data.content.length === 0) return;

        wx.showLoading({ title: '投递中...' });

        // Generate formatted date: YYYY.MM.DD
        const now = new Date();
        const dateStr = `${now.getFullYear()}.${(now.getMonth() + 1).toString().padStart(2, '0')}.${now.getDate().toString().padStart(2, '0')}`;

        setTimeout(async () => {
            wx.hideLoading();

            // SAVE REPLY
            // SAVE REPLY
            await db.collection('replies').add({
                data: {
                    postcardId: this.data.postcardId,
                    content: this.data.content,
                    targetName: this.data.targetName,
                    postcardImage: this.data.postcardImage,
                    date: dateStr,
                    createTime: db.serverDate()
                }
            });

            wx.showToast({ title: '已投递 📮', icon: 'success' });

            // Notify previous page
            const eventChannel = this.getOpenerEventChannel();
            if (eventChannel && eventChannel.emit) {
                eventChannel.emit('replySent');
            }

            setTimeout(() => {
                wx.navigateBack();
            }, 1000);
        }, 1000); // Reduce wait
    }
})
