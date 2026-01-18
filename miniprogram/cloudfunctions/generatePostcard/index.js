// 云函数入口文件
const cloud = require('wx-server-sdk');
const config = require('./config/index');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    const { postcardId, type = 'scenery', ...promptContext } = event;
    const wxContext = cloud.getWXContext();
    // Try to resolve OpenID early for file paths and logic
    let targetOpenId = event.openid || wxContext.OPENID || promptContext.openid;


    if (!postcardId) {
        return { success: false, error: 'Missing postcardId' };
    }

    console.log(`[generatePostcard v2-FIX] Start processing: ${postcardId}, Text: ${config.active.text}, Image: ${config.active.image}`);

    try {
        // 1. Update Status
        await db.collection('postcards').doc(postcardId).update({
            data: {
                aigcStatus: 'processing',
                aigcStartTime: db.serverDate()
            }
        });

        // 2. Load Providers Dynamically
        const textProviderName = config.active.text;
        const imageProviderName = config.active.image;
        let textProvider, imageProvider;

        try {
            textProvider = require(`./lib/providers/text/${textProviderName}`);
            imageProvider = require(`./lib/providers/image/${imageProviderName}`);
        } catch (e) {
            throw new Error(`Provider load failed: ${e.message}`);
        }

        // 3. Build Base Image Prompt
        // Load the specific prompt builder for the requested type (scenery, initial, etc.)
        let buildImagePrompt;
        try {
            buildImagePrompt = require(`./lib/prompts/image/${type}`) || require('./lib/prompts/image/scenery');
        } catch (e) {
            buildImagePrompt = require('./lib/prompts/image/scenery'); // Fallback
        }

        const baseImagePrompt = buildImagePrompt(promptContext);
        console.log('[generatePostcard] Base Image Prompt:', baseImagePrompt);

        // 4. Generate Text
        let textResult = {};
        try {
            textResult = await textProvider(promptContext, baseImagePrompt);
        } catch (textErr) {
            console.warn('[generatePostcard] Text Generation Failed', textErr);
        }

        const safeLocation = promptContext.spotName || promptContext.cityName || '旅途中';
        const safePetName = promptContext.petName || '我';

        const finalTitle = textResult.title || `${safeLocation}的奇遇`;
        const finalContent = textResult.content || `这里真不错！${safePetName}在这里玩得很开心，拍了张照片想第一时间分享给你！`;
        const finalSummary = textResult.summary || `来自${promptContext.cityName || '远方'}的明信片`;

        // 5. Generate Image (with Retry Loop)

        // 5.0 Pre-process Avatar URL (Convert cloud:// to https://)
        if (promptContext.avatarUrl && promptContext.avatarUrl.startsWith('cloud://')) {
            try {
                const tempRes = await cloud.getTempFileURL({
                    fileList: [promptContext.avatarUrl]
                });
                if (tempRes.fileList && tempRes.fileList[0].tempFileURL) {
                    console.log(`[generatePostcard] Converted CloudID to HTTPS: ${tempRes.fileList[0].tempFileURL}`);
                    promptContext.avatarUrl = tempRes.fileList[0].tempFileURL;
                }
            } catch (urlErr) {
                console.warn('[generatePostcard] Failed to convert avatarUrl to HTTPS:', urlErr);
            }
        }

        const MAX_ATTEMPTS = 4;
        let imageResult = null;
        let lastError = null;
        let finalImagePrompt = baseImagePrompt;

        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            try {
                // If attempt > 0, we need to rebuild the prompt with higher granularity
                if (attempt > 0) {
                    console.log(`[generatePostcard] Attempt ${attempt + 1}: Retrying with lower granularity (Level: ${attempt})`);
                    finalImagePrompt = buildImagePrompt({ ...promptContext, retryLevel: attempt });
                    console.log(`[generatePostcard] New Image Prompt (Level ${attempt}):`, finalImagePrompt);
                }

                console.log(`[generatePostcard] Calling Image Provider (${imageProviderName}) - Attempt ${attempt + 1}`);
                const providerConfig = config.providers[imageProviderName] || {};
                imageResult = await imageProvider(finalImagePrompt, providerConfig, promptContext);

                // If we reach here, generation succeeded
                if (imageResult && imageResult.imageUrl) {
                    console.log(`[generatePostcard] Image Generation Succeeded on attempt ${attempt + 1}`);
                    break;
                }
            } catch (err) {
                lastError = err;
                const isSensitiveError = err.message && (err.message.includes('sensitive') || err.message.includes('400') || err.message.includes('content_filter'));

                if (isSensitiveError) {
                    console.warn(`[generatePostcard] Attempt ${attempt + 1} failed due to content safety. Will try next granularity level.`);
                } else {
                    console.warn(`[generatePostcard] Attempt ${attempt + 1} failed (General error: ${err.message}). Will retry at same/next level.`);
                }

                // Update DB with retry count
                await db.collection('postcards').doc(postcardId).update({
                    data: {
                        aigcRetries: db.command.inc(1),
                        errorMsg: `Attempt ${attempt + 1} failed: ${err.message}`
                    }
                });

                if (attempt === MAX_ATTEMPTS - 1) {
                    throw err; // Final attempt failed
                }
            }
        }

        const rawImageUrl = imageResult.imageUrl;
        let finalImageUrl = rawImageUrl;

        // 5.1 Upload to Cloud Storage (Persistence)
        if (rawImageUrl && rawImageUrl.startsWith('http')) {
            try {
                const axios = require('axios');
                console.log(`[generatePostcard] Downloading image from: ${rawImageUrl}`);

                const response = await axios({
                    method: 'get',
                    url: rawImageUrl,
                    responseType: 'arraybuffer'
                });

                const buffer = Buffer.from(response.data, 'binary');
                const timestamp = Date.now();
                const randomStr = Math.random().toString(36).substr(2, 6);
                const cloudPath = `postcards/${targetOpenId || 'unknown'}/${timestamp}_${randomStr}.png`;

                console.log(`[generatePostcard] Uploading to Cloud Storage: ${cloudPath}`);
                const uploadRes = await cloud.uploadFile({
                    cloudPath: cloudPath,
                    fileContent: buffer,
                });

                if (uploadRes.fileID) {
                    finalImageUrl = uploadRes.fileID;
                    console.log(`[generatePostcard] Upload success, FileID: ${finalImageUrl}`);
                }
            } catch (uploadErr) {
                console.error('[generatePostcard] Image upload failed, falling back to raw URL:', uploadErr);
                // Fallback to raw URL if upload fails, but log error
            }
        }

        // 6. Update DB with Success
        await db.collection('postcards').doc(postcardId).update({
            data: {
                imageUrl: finalImageUrl,
                title: finalTitle,
                summary: finalSummary,
                content: finalContent,

                aigcPrompt: {
                    image: baseImagePrompt,
                    text: textResult.rawPrompt || 'See detailed logs' // We'll pass this back from provider if possible
                },
                aigcProvider: `${config.active.text}+${config.active.image}`,
                isReady: true,
                isAIGCCompleted: true,
                generatedTime: db.serverDate()
            }
        });

        // 7. Update User Source of Truth
        // Now that the card is ready, we tell the User State about it.
        // targetOpenId was resolved at start

        console.log('[generatePostcard] Initial OpenID Resolution:', { eventOpenId: event.openid, contextOpenId: wxContext.OPENID, targetOpenId });

        // Fallback: Fetch from Postcard if OpenID is missing
        if (!targetOpenId) {
            console.log('[generatePostcard] OpenID missing, fetching from postcard...');
            try {
                const cardRes = await db.collection('postcards').doc(postcardId).get();
                if (cardRes.data && cardRes.data._openid) {
                    targetOpenId = cardRes.data._openid;
                    console.log('[generatePostcard] Recovered OpenID from postcard:', targetOpenId);
                }
            } catch (fetchErr) {
                console.error('[generatePostcard] Failed to fetch postcard for OpenID recovery', fetchErr);
            }
        }

        if (targetOpenId) {
            console.log('[generatePostcard] Updating user:', targetOpenId);
            const updateRes = await db.collection('users').where({
                _openid: targetOpenId
            }).update({
                data: {
                    'pets.0.latestPostcardId': postcardId,
                    'pets.0.lastPostcardTime': db.serverDate()
                }
            });
            console.log('[generatePostcard] User Update Result:', updateRes);
        } else {
            console.warn('[generatePostcard] FATAL: No openid found anywhere, skipping user update');
        }

        return { success: true, imageUrl: finalImageUrl };

    } catch (err) {
        console.error('[generatePostcard] Error:', err);

        // Update DB with Failure
        await db.collection('postcards').doc(postcardId).update({
            data: {
                aigcStatus: 'failed',
                errorMsg: err.message,
                aigcRetries: db.command.inc(1)
            }
        });

        return { success: false, error: err.message };
    }
};
