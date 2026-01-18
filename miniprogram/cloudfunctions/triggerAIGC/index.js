// 云函数入口文件
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
    // Dispatcher Mode: Immediate Async Call (Fire-and-Forget)
    // We send the task to 'generatePostcard' and return immediately.

    console.log('[triggerAIGC] Dispatching to generatePostcard worker...', event);

    try {
        // We do NOT await the result of the function call to ensure "Fire and Forget" behavior.
        // However, in Cloud Functions, if we don't await, the execution context might freeze.
        // To properly support "Async" without await, we rely on the implementation of `callFunction` 
        // behaving in a way that at least sends the request.
        //
        // Warning: This depends on the specific behavior of the FaaS platform.
        // If this proves unreliable (function never runs), we might need to await it.
        // Given user request "do not wait for the new function return", we try to just trigger it.
        // NOTE: We wrap it in a Promise that we don't await, but we log the catch.

        cloud.callFunction({
            name: 'generatePostcard',
            data: {
                ...event,
                type: event.type || 'selfie'
            }
        }).catch(err => {
            console.error('[triggerAIGC] Async dispatch error (caught in background):', err);
        });

        // Immediately return success
        return { success: true, status: 'dispatched' };

    } catch (err) {
        console.error('[triggerAIGC] Dispatch failed immediately', err);
        return { success: false, error: err };
    }
};
