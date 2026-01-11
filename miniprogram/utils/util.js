const formatTime = date => {
    const year = date.getFullYear()
    const month = date.getMonth() + 1
    const day = date.getDate()
    const hour = date.getHours()
    const minute = date.getMinutes()
    const second = date.getSeconds()

    return `${[year, month, day].map(formatNumber).join('/')} ${[hour, minute, second].map(formatNumber).join(':')}`
}

const formatNumber = n => {
    n = n.toString()
    return n[1] ? n : `0${n}`
}

/**
 * Smart Time Display
 * - < 1 min: "刚刚"
 * - < 1 hour: "xx分钟前"
 * - < 24 hours: "xx小时前" (Simple relative)
 * - > 24 hours: "YYYY年M月D日" (Absolute Date)
 * @param {number} timestamp - MS timestamp
 */
const getFriendlyTime = (timestamp) => {
    if (!timestamp) return '';

    const now = Date.now();
    const diff = now - timestamp;

    // Future protection (if local time is behind server time slightly)
    if (diff < 0) return '刚刚';

    const oneMinute = 60 * 1000;
    const oneHour = 60 * oneMinute;
    const oneDay = 24 * oneHour;

    if (diff < oneMinute) {
        return '刚刚';
    }

    if (diff < oneHour) {
        const mins = Math.floor(diff / oneMinute);
        return `${mins}分钟前`;
    }

    if (diff < oneDay) {
        const hours = Math.floor(diff / oneHour);
        return `${hours}小时前`;
    }

    const oneMonth = 30 * oneDay;
    const oneYear = 12 * oneMonth;

    if (diff < oneMonth) {
        const days = Math.floor(diff / oneDay);
        return `${days}天前`;
    }

    if (diff < oneYear) {
        const months = Math.floor(diff / oneMonth);
        return `${months}个月前`;
    }

    const years = Math.floor(diff / oneYear);
    return `${years}年前`;
}

const previewLocalImage = (path) => {
    if (!path) return;

    // 1. Remote URL -> Direct Preview
    if (path.startsWith('http') || path.startsWith('//') || path.startsWith('wxfile://')) {
        wx.previewImage({ current: path, urls: [path] });
        return;
    }

    wx.showLoading({ title: '加载中...' });

    // 2. Resolve Local Path -> Copy to Temp -> Preview
    wx.getImageInfo({
        src: path,
        success: (res) => {
            const fs = wx.getFileSystemManager();
            // Create a safe temp path in user directory
            const ext = res.type === 'png' ? 'png' : 'jpg';
            const tempFilePath = `${wx.env.USER_DATA_PATH}/temp_preview_${Date.now()}.${ext}`;

            // Copy file from package/internal to user temp
            fs.copyFile({
                srcPath: res.path,
                destPath: tempFilePath,
                success: () => {
                    wx.hideLoading();
                    wx.previewImage({
                        current: tempFilePath,
                        urls: [tempFilePath]
                    });
                },
                fail: (err) => {
                    console.error('Copy failed, trying direct preview', err);
                    wx.hideLoading();
                    // Fallback to resolved path (sometimes works)
                    wx.previewImage({
                        current: res.path,
                        urls: [res.path]
                    });
                }
            });
        },
        fail: (err) => {
            console.error('GetInfo failed', err);
            wx.hideLoading();
            // Last resort fallback
            wx.previewImage({ current: path, urls: [path] });
        }
    });
}

module.exports = {
    formatTime,
    getFriendlyTime,
    previewLocalImage
}
