const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const { postcardId } = event;
    if (!postcardId) return { success: false, msg: 'Missing postcardId' };

    try {
        const res = await db.collection('postcards').doc(postcardId).get();
        return { success: true, data: res.data };
    } catch (err) {
        console.error('[getCardFromDB] Failed', err);
        return { success: false, error: err };
    }
};
