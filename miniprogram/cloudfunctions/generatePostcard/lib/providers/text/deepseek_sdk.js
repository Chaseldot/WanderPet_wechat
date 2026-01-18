const cloudbase = require("@cloudbase/js-sdk");
const adapter = require("@cloudbase/adapter-node");
const generatePrompt = require('../../prompts/text/postcard');

// 1. Install Adapter
const { sessionStorage } = adapter.genAdapter();
cloudbase.useAdapters(adapter);

// 2. Init App
const app = cloudbase.init({
    env: "wanderpet-4gcsg6tbc44278c9"
});

// 3. Init Auth
const auth = app.auth({
    storage: sessionStorage,
    captchaOptions: {
        openURIWithCallback: (...props) => console.log("open uri with callback", ...props),
    },
});

module.exports = async function (promptContext, baseImagePrompt) {
    console.log('[DeepSeek SDK] Initializing via JS-SDK + Adapter...');

    try {
        await auth.signInAnonymously();
        console.log('[DeepSeek SDK] Signed in anonymously');
    } catch (authErr) {
        console.error('[DeepSeek SDK] Auth Failed:', authErr);
    }

    const ai = app.ai();
    const model = ai.createModel('deepseek');

    const prompt = generatePrompt(promptContext);

    try {
        console.log(`[DeepSeek SDK] Generating text via JS-SDK...`);

        const res = await model.generateText({
            model: 'deepseek-v3.2',
            messages: [
                { role: 'user', content: prompt }
            ]
        });

        const content = res.text;
        console.log('[DeepSeek SDK v2-FIX-JS-SDK] Raw content:', content);

        let jsonStart = content.indexOf('{');
        let jsonEnd = content.lastIndexOf('}');

        if (jsonStart !== -1 && jsonEnd !== -1) {
            const jsonStr = content.substring(jsonStart, jsonEnd + 1);
            const result = JSON.parse(jsonStr);
            return {
                ...result,
                rawPrompt: prompt
            };
        } else {
            console.warn('[DeepSeek SDK] No JSON found in response');
            return {
                title: `${cityName}的惊喜`,
                content: content.substring(0, 100) + '...',
                summary: 'AI内容解析异常',
                rawPrompt: prompt
            };
        }

    } catch (e) {
        console.error('[DeepSeek SDK] API Call Failed:', e);
        if (e instanceof SyntaxError) {
            return {
                title: '旅行的惊喜',
                content: '这里风景真好，忍不住想和你分享！',
                summary: 'AI解析失败'
            };
        }
        throw e;
    }
};
