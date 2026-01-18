const OpenAI = require('openai');

/**
 * Volcano Engine Ark (Jimeng 4.5 / Seedream) Provider
 * Uses official OpenAI SDK with Ark-specific parameters
 * Ref: https://www.volcengine.com/docs/82379/1266395
 */
module.exports = async function (prompt, config, context = {}) {
    // Configuration
    // API config usually provides full endpoint: https://ark.cn-beijing.volces.com/api/v3/images/generations

    const { url, apiKey, modelKey } = config;
    const { avatarUrl } = context;

    // Extract Base URL (remove /images/generations if present)
    // OpenAI SDK expects baseURL to be the root or API root
    let baseURL = url;
    if (url.includes('/images/generations')) {
        baseURL = url.split('/images/generations')[0];
    }

    console.log('[VolcArkProvider] Initializing OpenAI SDK...', {
        baseURL,
        model: modelKey,
        mode: avatarUrl ? 'Img2Img' : 'Txt2Img'
    });

    if (!apiKey) {
        throw new Error('Volc Ark API Key is missing');
    }

    const client = new OpenAI({
        apiKey: apiKey,
        baseURL: baseURL,
        timeout: 120000 // 120s
    });

    // Construct Body based on Official Ark V3 Docs & User Example
    // Node.js OpenAI SDK merges top-level properties into the request body for unknown keys.
    const params = {
        model: modelKey,
        prompt: prompt,
        size: "2K", // User example uses 2K. (Alternatively "1440x2560")
        response_format: "url",
        // Custom Parameters (equivalent to Python's extra_body)
        watermark: false, // Default to false for postcards
    };

    if (avatarUrl) {
        // Ark Parameter: 'image'
        // Supports String URL or Array of String URLs. User example uses string.
        // We pass the string directly if strict, or array if compatible. 
        // User example: "image": "url"
        console.log('[VolcArkProvider] Injecting reference image:', avatarUrl);
        params.image = avatarUrl;
    }

    try {
        console.log('[VolcArkProvider] Calling API with params:', params);
        const response = await client.images.generate(params);

        // Response Standard: { created, data: [{ url, ... }] }
        if (response.data && response.data.length > 0) {
            const resultUrl = response.data[0].url;
            console.log('[VolcArkProvider] Success:', resultUrl);
            return { imageUrl: resultUrl };
        } else {
            throw new Error('No image data in OpenAI SDK response');
        }

    } catch (err) {
        console.error('[VolcArkProvider] SDK Error:', err);
        // Ark error messages are often inside err.response.data
        const apiError = err.response ? JSON.stringify(err.response.data) : err.message;
        throw new Error(`Volc Ark Failed: ${apiError}`);
    }
};
