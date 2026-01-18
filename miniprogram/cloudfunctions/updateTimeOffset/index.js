const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
    const { OPENID } = cloud.getWXContext();
    let openid = OPENID || event.debugOpenId;
    const { addHours } = event;

    if (!openid) return { success: false, error: 'NO_OPENID' };

    try {
        const offsetMs = (addHours || 0) * 60 * 60 * 1000;

        // 1. 仅更新数据库中的 timeOffset
        const res = await db.collection('users').where({ _openid: openid }).update({
            data: {
                timeOffset: _.inc(offsetMs),
                updatedTime: db.serverDate()
            }
        });

        // 纯解耦：只告诉前端更新成功了，不负责计算新状态
        // 前端自己决定什么时候去拉取最新的 getPetState
        return {
            success: true,
            updated: res.stats.updated
        };

    } catch (err) {
        console.error('[Cloud] updateTimeOffset failed', err);
        return { success: false, error: err };
    }
};
