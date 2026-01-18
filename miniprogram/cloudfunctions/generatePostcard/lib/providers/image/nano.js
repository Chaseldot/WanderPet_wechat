// Nano Banana Image Provider
// (Assuming generic Stable Diffusion / Replicate style API structure)
const axios = require('axios');

module.exports = async function (prompt, config, context = {}) {
    const { url, apiKey, modelKey } = config;
    const { avatarUrl } = context;

    console.log('[NanoBananaProvider] Generating image...', {
        url,
        hasKey: !!apiKey,
        hasModel: !!modelKey,
        hasAvatar: !!avatarUrl
    });

    if (!url) {
        throw new Error('Nano Banana API URL is missing in config');
    }

    // Construct Payload
    // If avatarUrl exists, we assume Img2Img is desired.
    // We pass 'prompt', 'image_url' (or 'init_image'), and 'model'

    // NOTE: This payload structure is GENERIC. The user may need to adjust fields 
    // (e.g., 'input' object vs top-level fields) based on their actual private API.

    const payload = {
        prompt: prompt,
        model: modelKey || 'stable-diffusion-v1-5', // Default if not set
        num_inference_steps: 30,
        guidance_scale: 7.5,
        width: 576,  // 9:16 aspect ratio roughly (512x912) or 576x1024
        height: 1024
    };

    if (avatarUrl) {
        console.log('[NanoBananaProvider] Using Img2Img mode with avatar:', avatarUrl);
        payload.image_url = avatarUrl;
        payload.init_image = avatarUrl; // Redundant common field
        payload.strength = 0.75; // Creation strength (how much to change)
        payload.controlnet_type = 'canny'; // Hypothetical - maybe user's API supports this?
    }

    try {
        const response = await axios.post(url, payload, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            timeout: 60000 // 60s timeout
        });

        // Parse Response
        // Common formats: 
        // 1. { output: ["url"] }
        // 2. { data: [{ url: "..." }] }
        // 3. { image_url: "..." }

        let imageUrl = '';
        const data = response.data;

        if (data.output && Array.isArray(data.output)) {
            imageUrl = data.output[0];
        } else if (data.data && Array.isArray(data.data)) {
            imageUrl = data.data[0].url;
        } else if (data.image_url) {
            imageUrl = data.image_url;
        } else if (typeof data === 'string' && data.startsWith('http')) {
            imageUrl = data;
        }

        if (!imageUrl) {
            console.error('[NanoBananaProvider] Unexpected response format:', data);
            throw new Error('No image URL found in Nano Banana response');
        }

        console.log('[NanoBananaProvider] Success:', imageUrl);
        return { imageUrl };

    } catch (err) {
        console.error('[NanoBananaProvider] Request Failed:', err.response ? err.response.data : err.message);
        throw new Error(`Nano Banana API Failed: ${err.message}`);
    }
};
