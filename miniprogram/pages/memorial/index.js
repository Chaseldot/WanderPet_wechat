import { mockService } from '../../services/mockData';

const app = getApp();

Page({
  data: {
    petInfo: {
      name: '咪咪',
      status: '已出发旅行 128 天',
      avatar: '../../images/avatar_mock.png'
    },
    importantDays: [],
    replies: [],

    // Modal Data
    showAddModal: false,
    isEditing: false,
    editingId: null, // Track which ID we are editing
    newDay: {
      title: '',
      date: '',
      icon: '📅',
      isSystem: false
    },
    navHeight: 0 // For layout spacing
  },

  onLoad: function () {
    const { state: { statusBarHeight, menuButtonBoundingRect } } = app.getSystemInfo ? { state: app.getSystemInfo() } : { state: { statusBarHeight: 20 } };
    // Standard Custom Nav Bar Height calculation
    // Fallback if app.getSystemInfo is not providing what we expect, but usually:
    // We can just use statusBarHeight + 44 (standard nav bar content height)
    const sys = wx.getSystemInfoSync();
    this.setData({
      navHeight: sys.statusBarHeight + 44
    });
  },

  onShow: function () {
    this.loadData();
  },

  loadData: function () {
    const replies = mockService.getAllReplies();
    const days = mockService.getImportantDays();
    const status = mockService.getPetStatus(); // Fetch real-time status

    // UPDATE: Calculate "Traveling for X days" dynamic status
    const departureDay = mockService.getDepartureDay();
    // Default to today if something fails, but mock data ensures it exists
    const startStr = departureDay ? (departureDay.fullDate || departureDay.dateStr) : '2025-01-01';
    const start = new Date(startStr);
    const now = new Date();
    // Reset hours for clean day diff
    start.setHours(0, 0, 0, 0);
    now.setHours(0, 0, 0, 0);

    // Logic: If start > now (future), it's 0 days. Else calc diff.
    let diffDays = 0;
    if (now >= start) {
      const diffTime = Math.abs(now - start);
      diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    this.setData({
      'petInfo.status': `已出发旅行 ${diffDays} 天`,
      'petInfo.statusName': status.desc || '旅行中', // Bind real status
      'petInfo.statusIcon': status.icon,
      'petInfo.statusColor': status.color || '#4A90E2' // Add color binding
    });

    // Process countdowns
    let processedDays = days.map(day => {
      const dateToUse = day.fullDate || this.convertToFullDate(day.dateStr);
      // Use dynamic target calculation if not explicitly set (or if we want to refresh it)
      // Note: _getDefaultDays used to set targetDate hardcoded. 
      // We prefer dynamic to handle "Today" correctly.
      return {
        ...day,
        displayDate: this.formatDisplayDate(dateToUse),
        daysLeft: this.calculateCountdown(day.targetDate || this.getNextTargetDate(dateToUse))
      };
    });

    // Sort: System Day First, then by daysLeft ASC
    processedDays.sort((a, b) => {
      if (a.isSystem) return -1;
      if (b.isSystem) return 1;
      return a.daysLeft - b.daysLeft;
    });

    this.setData({
      replies: replies,
      importantDays: processedDays
    });
  },

  // --- Logic Helpers ---
  parseLocalDate(dateStr) {
    if (!dateStr) return new Date();
    // Handle YYYY-MM-DD explicitly to avoid UTC issues
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    }
    return new Date(dateStr); // Fallback
  },

  formatDisplayDate(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-');
    return `${y}年${parseInt(m)}月${parseInt(d)}日`;
  },

  convertToFullDate(chineseStr) {
    return '2025-01-01'; // Fallback
  },

  getNextTargetDate(fullDateStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const target = this.parseLocalDate(fullDateStr);

    // We want the next anniversary relative to Today
    // 1. Set target year to current year
    target.setFullYear(today.getFullYear());

    // 2. If target (this year) is strictly BEFORE today, move to next year
    // Date comparison uses valueOf (ms).
    if (target < today) {
      target.setFullYear(today.getFullYear() + 1);
    }
    return target;
  },

  calculateCountdown: function (targetDateObjOrStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let target;
    if (typeof targetDateObjOrStr === 'string') {
      // If string passed, parse safely
      target = this.parseLocalDate(targetDateObjOrStr);
    } else {
      target = targetDateObjOrStr;
    }
    // Ensure target is midnight (parseLocalDate does this, but safely ensure)
    target.setHours(0, 0, 0, 0);

    const diff = target - today;
    if (diff < 0) return 0;
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  },

  // --- Add/Edit Modal ---

  // 1. ADD NEW
  onAddDayTap: function () {
    if (this.data.importantDays.length >= 3) {
      wx.showToast({ title: '只能添加3个哦', icon: 'none' });
      return;
    }

    const today = new Date();
    const y = today.getFullYear();
    const m = (today.getMonth() + 1).toString().padStart(2, '0');
    const d = today.getDate().toString().padStart(2, '0');

    this.setData({
      showAddModal: true,
      isEditing: false,
      editingId: null,
      newDay: {
        title: '',
        date: `${y}-${m}-${d}`,
        icon: '📅',
        isSystem: false
      }
    });
  },

  // 2. EDIT EXISTING
  // 2. EDIT EXISTING
  onEditDayTap: function (e) {
    const id = e.currentTarget.dataset.id;
    // Use loose equality (==) to handle string/number id mismatch
    const day = this.data.importantDays.find(d => d.id == id);
    if (!day) return;

    // Restriction: Departure Day (System) is immutable
    if (day.isSystem) {
      wx.showToast({ title: '出发日不可更改哦', icon: 'none' });
      return;
    }

    this.setData({
      showAddModal: true,
      isEditing: true,
      editingId: id,
      newDay: {
        title: day.title,
        date: day.fullDate,
        icon: day.icon,
        isSystem: !!day.isSystem
      }
    });
  },

  onCloseModal: function () {
    this.setData({ showAddModal: false });
  },

  stopProp: function () { },

  onTitleInput: function (e) {
    this.setData({ 'newDay.title': e.detail.value });
  },

  onDateChange: function (e) {
    this.setData({ 'newDay.date': e.detail.value });
  },

  onIconSelect: function (e) {
    this.setData({ 'newDay.icon': e.currentTarget.dataset.icon });
  },

  onSaveDay: function () {
    const { title, date, icon, isSystem } = this.data.newDay;

    // Validation
    if (!title) {
      wx.showToast({ title: '请输入标题', icon: 'none' });
      return;
    }

    // Calculate Target
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let target = new Date(date);
    target.setHours(0, 0, 0, 0);

    // Rule:
    // 1. If date > today: Target is that specific date (Countdown to future event)
    // 2. If date <= today: Treat as recurring anniversary (Next occurrence)

    if (target <= today) {
      // It's a past/today event -> Recur to next timestamp
      const currentYear = today.getFullYear();
      target.setFullYear(currentYear);
      if (target < today) {
        target.setFullYear(currentYear + 1);
      }
    }
    // Else: keep target as the future date selected

    const targetDateStr = `${target.getFullYear()}-${(target.getMonth() + 1).toString().padStart(2, '0')}-${target.getDate().toString().padStart(2, '0')}`;

    const dayPayload = {
      title: title,
      fullDate: date,
      icon: icon,
      targetDate: targetDateStr,
      isSystem: isSystem
    };

    if (this.data.isEditing) {
      // Update
      const success = mockService.updateImportantDay(this.data.editingId, dayPayload);
      if (success) {
        wx.showToast({ title: '已更新', icon: 'success' });
      }
    } else {
      // Create
      const success = mockService.addImportantDay(dayPayload); // Service enforces limit too
      if (success) {
        wx.showToast({ title: '已添加', icon: 'success' });
      } else {
        wx.showToast({ title: '数量已达上限', icon: 'none' });
      }
    }

    this.setData({ showAddModal: false });
    this.loadData();
  },

  onDeleteDay: function () {
    if (this.data.newDay.isSystem) {
      wx.showToast({ title: '系统纪念日不可删除', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这个日子吗？',
      success: (res) => {
        if (res.confirm) {
          mockService.deleteImportantDay(this.data.editingId);
          this.setData({ showAddModal: false });
          this.loadData();
        }
      }
    });
  },

  // --- Letter Interaction ---
  onReplyTap: function (e) {
    const id = e.currentTarget.dataset.id;
    // Use loose equality (==) as dataset ids are strings but mock ids might be numbers
    const reply = this.data.replies.find(r => r.id == id);

    if (reply) {
      wx.showModal({
        title: `To: ${reply.targetName}`,
        content: `${reply.date}\n\n${reply.content}`,
        showCancel: false,
        confirmText: "关闭"
      });
    }
  },

  onPostcardTap: function (e) {
    const pid = e.currentTarget.dataset.postcardId;
    if (pid) {
      wx.navigateTo({
        url: `/pages/detail/index?id=${pid}`
      });
    }
  }
})