import { mockService } from '../../services/mockData';

const app = getApp();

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

    loadPostcardData: function (id) {
        const cardData = mockService.getPostcard(id);
        if (cardData) {
            this.setData({
                postcard: cardData,
                isFavorite: !!cardData.favorite,
                userNote: cardData.userNote || '',
                replied: !!cardData.replied
            });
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

    onFavorite: function () {
        const newState = !this.data.isFavorite;

        // Persist
        mockService.updatePostcard(this.data.currentId, { favorite: newState });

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
        const name = card.title || card.eventName || '明信片';

        wx.navigateTo({
            url: `/pages/letter/index?id=${card.id}&name=${name}&image=${imgUrl}`,
            events: {
                replySent: () => {
                    // Update Local State
                    this.setData({ replied: true });
                    // Persist
                    mockService.updatePostcard(this.data.currentId, { replied: true });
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

    onSaveNote: function () {
        const content = this.data.tempNote;

        // Persist
        mockService.updatePostcard(this.data.currentId, { userNote: content });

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
