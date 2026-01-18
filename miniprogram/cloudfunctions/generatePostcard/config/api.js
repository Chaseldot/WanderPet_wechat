// API Configuration (Credentials & Endpoints)
module.exports = {
    deepseek: {
        url: 'https://api.deepseek.com/chat/completions',
        apiKey: process.env.DEEPSEEK_API_KEY,
        model: 'deepseek-chat'
    },
    nano_banana: {
        url: 'https://api.banana.dev',
        apiKey: process.env.BANANA_API_KEY || '',
        modelKey: process.env.BANANA_MODEL_KEY || ''
    },
    volc_ark: {
        // Standard Ark Endpoint for CV Generations
        url: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        apiKey: process.env.VOLC_ARK_API_KEY || '',
        // IMPORTANT: For Ark, 'model' is usually an Endpoint ID (e.g., ep-2024...)
        modelKey: process.env.VOLC_ARK_MODEL_EP || 'doubao-image-seedream-4.5'
    },
    hunyuan: {
        // Future Placeholder
    }
};
