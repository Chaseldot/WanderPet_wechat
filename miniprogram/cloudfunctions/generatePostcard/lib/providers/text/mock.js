// Mock Text Provider
module.exports = async function (context, imagePrompt) {
    console.log('[MockTextProvider] Generating text for context:', context);

    await new Promise(resolve => setTimeout(resolve, 500));

    const city = context.city || '未知城市';

    return {
        title: `(Mock) 在${city}的奇遇`,
        content: `(Mock AI) 亲爱的，我正在${city}旅行。这里的一切都太棒了！`,
        summary: `(Mock Summary) 一张在${city}的照片`,
        rawPrompt: `Mock prompt for ${city}`
    };
};
