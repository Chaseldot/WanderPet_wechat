const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const { cardData } = event;
    const { OPENID } = cloud.getWXContext();
    const openid = OPENID || event.debugOpenId;

    if (!cardData) {
        return { success: false, msg: 'No card data provided' };
    }

    try {
        // Fix: generatedTime passed from other functions (over JSON) determines string type.
        // Convert back to Date object for consistency with createTime.
        if (cardData.generatedTime && typeof cardData.generatedTime === 'string') {
            cardData.generatedTime = new Date(cardData.generatedTime);
        }

        // Enrich with security fields
        const dataToSave = {
            ...cardData,
            _openid: openid,
            updatedTime: db.serverDate()
        };

        // If _id is provided, treat as Update (or set with custom ID)
        // If not, Add
        if (cardData._id) {
            // Check existence? Or just set?
            // "doc.set" replaces. "doc.update" updates.
            // Let's assume this is mostly for creation or full set.
            // Using "add" is safer for creation.
            // But if user wants "set", maybe they want to specify ID.
            // I'll stick to 'add' for now, or allow logic.
            // Actually, for generateFirstCard, we probably just want to add.
            // User requested "setcardtoDB".
            // I will return the result.

            // NOTE: cloud db 'add' automatically generates _id if not present. 
            // If _id IS present in data, standard mongo allows it, wx cloud sometimes restricts customizing _id on client but cloud side is okay.
            // Let's try add.
            delete dataToSave._id; // Let DB generate ID to be safe
            const res = await db.collection('postcards').add({
                data: {
                    ...dataToSave,
                    createTime: db.serverDate() // Ensure createTime
                }
            });
            return { success: true, _id: res._id };
        } else {
            const res = await db.collection('postcards').add({
                data: {
                    ...dataToSave,
                    createTime: db.serverDate()
                }
            });
            return { success: true, _id: res._id };
        }

    } catch (err) {
        console.error('[setCardToDB] Failed', err);
        return { success: false, error: err };
    }
};
