const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const { OPENID } = cloud.getWXContext();
    let openid = OPENID || event.debugOpenId;

    if (!openid) return { success: false, error: 'NO_OPENID' };

    try {
        const userRes = await db.collection('users').where({ _openid: openid }).get();

        if (userRes.data.length === 0) {
            // User does not exist, return isNew: true
            return { success: true, isNew: true, openid: openid };
        } else {
            // User exists, return user data
            return { success: true, isNew: false, user: userRes.data[0], openid: openid };
        }
    } catch (err) {
        console.error('[Cloud] login failed', err);
        return { success: false, error: err };
    }
};
