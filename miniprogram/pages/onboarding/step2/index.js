// pages/onboarding/step2/index.js
const app = getApp();

Page({
  data: {
    petName: '',
    petType: 'cat', // Default to cat
    memories: '',
    personalityTags: [
      { id: 1, name: '活泼', selected: false },
      { id: 2, name: '安静', selected: false },
      { id: 3, name: '粘人', selected: false },
      { id: 4, name: '高冷', selected: false },
      { id: 5, name: '贪吃', selected: false },
      { id: 6, name: '胆小', selected: false },
      { id: 7, name: '勇敢', selected: false },
      { id: 8, name: '聪明', selected: false },
    ]
  },

  onLoad() {
    // Check if we have data from step 1
    if (!app.globalData.tempOnboarding || !app.globalData.tempOnboarding.avatarUrl) {
      wx.showToast({ title: '请先上传头像', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  onNameInput(e) {
    this.setData({ petName: e.detail.value.trim() });
  },

  onTypeSelect(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ petType: type });
  },

  onMemoriesInput(e) {
    this.setData({ memories: e.detail.value.trim() });
  },

  onToggleTag(e) {
    const index = e.currentTarget.dataset.index;
    const tags = this.data.personalityTags;
    tags[index].selected = !tags[index].selected;
    this.setData({ personalityTags: tags });
  },

  onNext() {
    if (!this.data.petName) return;

    const selectedTags = this.data.personalityTags
      .filter(t => t.selected)
      .map(t => t.name);

    // Save step 2 data
    app.globalData.tempOnboarding = {
      ...app.globalData.tempOnboarding,
      petName: this.data.petName,
      petType: this.data.petType,
      personality: selectedTags,
      memories: this.data.memories
    };

    wx.navigateTo({
      url: '/pages/onboarding/step3/index'
    });
  }
})