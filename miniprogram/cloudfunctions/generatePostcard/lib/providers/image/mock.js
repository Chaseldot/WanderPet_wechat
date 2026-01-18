// Mock Image Provider
module.exports = async function (prompt, config) {
    console.log('[MockImageProvider] Generating image for prompt:', prompt);

    // Simulate delay
    await new Promise(resolve => setTimeout(resolve, config.delayMs || 2000));

    // Return a random placeholder image
    const randomId = Math.floor(Math.random() * 1000);
    return {
        imageUrl: `https://picsum.photos/seed/${randomId}/800/600`, // Using dummy image service
        provider: 'mock'
    };
};
