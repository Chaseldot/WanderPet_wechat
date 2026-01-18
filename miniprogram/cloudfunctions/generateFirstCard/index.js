const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const { OPENID } = cloud.getWXContext();
    // Prioritize Context OPENID, then event.openid (for inter-cloud), then debugOpenId
    const openid = OPENID || event.openid || event.debugOpenId;

    const { petName, avatarUrl, personality, memories } = event;

    try {
        // 1. Prepare Initial Card Data
        // Use local static resource for reliability
        const finalImageUrl = avatarUrl || '/images/mock_scenery.png';

        // Use default if petName is missing
        const safePetName = petName || '你的伙伴';

        const title = `${safePetName}正在整理背包，准备出发探索世界...`;
        const content = `你好！我是${safePetName}。\n我们将一起去往很多很美的地方。我会给你写好多好多好玩的内容哦`;
        const summary = '初探世界的冒险';

        const cardData = {
            type: 'initial',
            isReady: true, // Ready immediately
            isAIGCCompleted: true,
            imageUrl: finalImageUrl,

            // --- AIGC Content Fields ---
            title: title,
            content: content,
            summary: summary,
            petName: safePetName,
            event_name: 'initial', // Consistent field

            // --- Metadata ---
            location: '温暖的家', // Display location (Legacy)
            country: 'CN',
            city: 'BJ',
            spot: 'HOME',
            countryName: event.countryName || '中国',
            cityName: event.cityName || '北京',
            spotName: event.spotName || '温暖的家',

            // petName already set above
            date: (() => {
                const now = new Date();
                const year = now.getFullYear();
                const month = (now.getMonth() + 1).toString().padStart(2, '0');
                const day = now.getDate().toString().padStart(2, '0');
                return `${year}.${month}.${day}`;
            })(),
            topic: 'basic', // Required: 'basic'
            eventId: null,   // Required: empty/null

            // --- Status and timestamps ---
            // createTime: will be set in setCardToDB
            generatedTime: new Date(), // Use local time only, serverDate() fails over JSON
            receivedTime: null,
            isAIGCCompleted: true,
            isReady: true,
        };

        // 2. Call setCardToDB (Internal Call)
        const setRes = await cloud.callFunction({
            name: 'setCardToDB',
            data: {
                cardData,
                debugOpenId: openid // Pass implicit openid to inner function
            }
        });

        if (!setRes.result || !setRes.result.success) {
            throw new Error('Failed to set card to DB: ' + (setRes.result ? setRes.result.error : 'Unknown'));
        }

        const newCardId = setRes.result._id;

        // 3. Update User's Latest Postcard ID
        // This ensures Home Page sees it as "New"
        await db.collection('users').where({ _openid: openid }).update({
            data: {
                'pets.0.latestPostcardId': newCardId,
                'pets.0.lastPostcardTime': db.serverDate()
            }
        });

        return { success: true, postcardId: newCardId };

    } catch (err) {
        console.error('[generateFirstCard] Failed', err);
        return { success: false, error: err };
    }
};
