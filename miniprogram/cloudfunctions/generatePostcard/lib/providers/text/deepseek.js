const axios = require('axios');
const config = require('../../../config'); // Uplevel import
const buildTextPrompt = require('../../prompts/text/postcard');

// DeepSeek Provider
module.exports = async function (context, imagePrompt) {
    console.log('[DeepSeekProvider] Generating text for context:', context);

    const providerConfig = config.providers.deepseek;

    // 1. Build Prompt directly using the specialized template
    const systemPrompt = buildTextPrompt(context);

    console.log('[DeepSeekProvider] System Prompt:', systemPrompt);

    // 2. Prepare API Request
    if (!providerConfig.apiKey) {
        console.warn('[DeepSeekProvider] No API Key found, using mock fallback.');
        return {
            title: `(Fallback) ${context.city}的${context.weather || '晴天'}`,
            content: `主人，我没有找到API Key，只能自己编了。我在${context.city}玩得很开心！希望你也能来。`,
            summary: `在${context.city}游玩的明信片`
        };
    }

    try {
        const response = await axios.post(
            providerConfig.url,
            {
                model: providerConfig.model,
                messages: [
                    { role: 'system', content: 'You are a creative writer roleplaying as a cute pet.' },
                    { role: 'user', content: systemPrompt }
                ],
                temperature: 0.7,
                max_tokens: 500,
                response_format: { type: 'json_object' }
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${providerConfig.apiKey}`
                },
                timeout: 10000
            }
        );

        const choice = response.data.choices && response.data.choices[0];
        const rawContent = choice.message.content;

        let result;
        try {
            result = JSON.parse(rawContent);
        } catch (parseErr) {
            const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                result = JSON.parse(jsonMatch[0]);
            } else {
                throw new Error('Could not parse JSON');
            }
        }

        return {
            title: result.title || `在${context.city || '旅途'}的奇妙冒险`,
            content: result.content || rawContent,
            summary: result.summary || `${context.city || '远方'}的明信片`,
            rawPrompt: systemPrompt
        };

    } catch (err) {
        console.error('[DeepSeekProvider] API Call Failed:', err.message);
        throw err;
    }
};
