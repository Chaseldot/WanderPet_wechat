const app = getApp();
const db = wx.cloud.database();



const util = require('../../utils/util');

Page({
    data: {
        // ...
        navBarHeight: 44,
        statusBarHeight: 20,
        postcard: null,
        isLatest: false,
        isFavorite: false,
        userNote: '',

        // Modal State
        showNoteModal: false,
        tempNote: '',

        // Reply State
        replied: false,

        // Current ID
        currentId: null
    },

    onLoad: function (options) {
        // ... (Keep existing)
        const systemInfo = wx.getSystemInfoSync();
        const id = options.id || 1;
        const isLatest = options.isLatest === 'true';

        this.setData({
            statusBarHeight: systemInfo.statusBarHeight,
            isLatest: isLatest,
            currentId: id
        });

        this.loadPostcardData(id);
    },

    loadPostcardData: async function (id) {
        wx.showLoading({ title: '加载中...' });
        try {
            // const cardData = await gameService.getPostcard(id);
            // New API: getPostcardDetail
            const res = await wx.cloud.callFunction({
                name: 'getPostcardDetail',
                data: { postcardId: id }
            });

            let cardData = res.result.data || res.result;

            if (cardData) {
                // --- H5 Compatibility: Image URL Conversion ---
                if (cardData.imageUrl && cardData.imageUrl.startsWith('cloud://')) {
                    try {
                        const urlRes = await wx.cloud.getTempFileURL({
                            fileList: [cardData.imageUrl]
                        });
                        if (urlRes.fileList && urlRes.fileList[0] && urlRes.fileList[0].status === 0) {
                            cardData.imageUrl = urlRes.fileList[0].tempFileURL;
                        }
                    } catch (urlErr) {
                        console.error('[Detail] URL conversion failed', urlErr);
                    }
                }

                this.setData({
                    postcard: cardData,
                    isFavorite: !!cardData.favorite,
                    userNote: cardData.userNote || '',
                    replied: !!cardData.replied
                });

                // Mark as Read/Ready if not already
                const updateData = {};
                if (!cardData.isReady) {
                    updateData.isReady = true;
                    updateData.receivedTime = db.serverDate();
                }
                if (!cardData.isRead) {
                    updateData.isRead = true;
                }

                if (Object.keys(updateData).length > 0) {
                    db.collection('postcards').doc(id).update({
                        data: updateData
                    }).then(() => {
                        console.log('Postcard record updated (ready/read)');
                    }).catch(console.error);
                }
            }
        } catch (err) {
            console.error('[Detail] load failed', err);
        } finally {
            wx.hideLoading();
        }
    },

    onPreviewImage: function () {
        if (this.data.postcard && this.data.postcard.imageUrl) {
            util.previewLocalImage(this.data.postcard.imageUrl);
        }
    },

    onBackTap: function () {
        wx.navigateBack();
    },

    // Catch empty event to prevent scroll
    preventMove: function () { },

    onFavorite: async function () {
        const newState = !this.data.isFavorite;

        // Persist
        await db.collection('postcards').doc(this.data.currentId).update({
            data: { favorite: newState }
        });

        this.setData({
            isFavorite: newState
        });

        wx.showToast({
            title: newState ? '已收藏 ✨' : '已取消收藏',
            icon: 'none'
        });
    },

    onReply: function () {
        if (!this.data.isLatest) return;
        if (this.data.replied) {
            wx.showToast({ title: '已经回过信啦', icon: 'none' });
            return;
        }

        const card = this.data.postcard;
        // Encode image url to avoid parsing errors
        const imgUrl = encodeURIComponent(card.imageUrl || '');
        // User requested: targetName should be the postcard's summary
        const name = card.summary || card.title || card.eventName || '明信片';

        wx.navigateTo({
            url: `/pages/letter/index?id=${this.data.currentId}&name=${name}&image=${imgUrl}`,
            events: {
                replySent: async () => {
                    // Update Local State
                    this.setData({ replied: true });
                    // Persist
                    await db.collection('postcards').doc(this.data.currentId).update({
                        data: { replied: true }
                    });
                }
            }
        });
    },

    // --- Annotation Modal Logic ---
    onAddNote: function () {
        this.setData({
            showNoteModal: true,
            tempNote: this.data.userNote || ''
        });
    },

    onCloseNoteModal: function () {
        this.setData({ showNoteModal: false });
    },

    onNoteInput: function (e) {
        this.setData({ tempNote: e.detail.value });
    },

    onSaveNote: async function () {
        const content = this.data.tempNote;

        // Persist
        await db.collection('postcards').doc(this.data.currentId).update({
            data: { userNote: content }
        });

        this.setData({
            userNote: content,
            showNoteModal: false
        });

        if (content) {
            wx.showToast({ title: '已保存', icon: 'success' });
        }
    },
    // ------------------------------

    onViewReply: function () {
        wx.showToast({
            title: '查看往期回信...',
            icon: 'none'
        });
    },

    onShare: function () {
        wx.showToast({
            title: '正在生成海报...',
            icon: 'none'
        });
    }
})
