// pages/onboarding/step3/index.js
const app = getApp();

Page({
    data: {
        statusText: '正在生成第一张明信片...'
    },

    onLoad() {
        this.startInitialization();
    },

    async startInitialization() {
        const data = app.globalData.tempOnboarding;
        if (!data) {
            wx.reLaunch({ url: '/pages/onboarding/step1/index' });
            return;
        }

        try {
            // 0. Ensure OpenID is available (Refresh if missing)
            let openid = app.globalData.openid;
            if (!openid) {
                const loginRes = await wx.cloud.callFunction({ name: 'login' });
                if (loginRes.result && loginRes.result.openid) {
                    openid = loginRes.result.openid;
                    app.globalData.openid = openid;
                } else {
                    wx.showToast({ title: '登录失败，请重试', icon: 'none' });
                    throw new Error('Could not retrieve OpenID during onboarding refresh');
                }
            }

            // 1. Upload Avatar
            const cloudPath = `avatars/${openid}/${Date.now()}.png`;
            const uploadRes = await wx.cloud.uploadFile({
                cloudPath: cloudPath,
                filePath: data.avatarUrl
            });
            const avatarFileID = uploadRes.fileID;

            // 2. Create Account (Handle existing user case for retries)
            const res = await wx.cloud.callFunction({
                name: 'createAccount',
                data: {
                    petName: data.petName,
                    petType: data.petType, // Pass petType
                    avatarUrl: avatarFileID,
                    personality: data.personality,
                    memories: data.memories
                }
            });

            // Check Success OR Existing User (Idempotency)
            let user = null;
            if (res.result && res.result.success) {
                user = res.result.user;
            } else if (res.result && res.result.error === 'USER_EXISTS' && res.result.user) {
                console.log('User already exists, recovering session...');
                user = res.result.user;
            } else {
                throw new Error(res.result.error || 'Unknown error');
            }

            if (user) {

                // 3. Generate First Card (Explicit Request)
                this.setData({ statusText: '正在绘制第一张纪念...' });

                // We try to generate card. If it fails due to duplication, ideally it should be handled there.
                // Or we can blindly call it.
                await wx.cloud.callFunction({
                    name: 'generateFirstCard',
                    data: {
                        petName: data.petName,
                        avatarUrl: avatarFileID,
                        personality: data.personality,
                        memories: data.memories,
                        // Pass localized names from the user object (pets[0])
                        countryName: (user.pets && user.pets[0]) ? user.pets[0].countryName : undefined,
                        cityName: (user.pets && user.pets[0]) ? user.pets[0].cityName : undefined,
                        spotName: (user.pets && user.pets[0]) ? user.pets[0].spotName : undefined
                    }
                }).catch(err => {
                    console.warn('First card generation skipped or failed:', err);
                    // Non-critical if user already exists
                });

                this.setData({ statusText: '准备就绪！' });

                // Update global data via helper to unblock Home page
                app.markRegistrationComplete(user);
                app.globalData.openid = user._openid;

                // Clear temp data
                app.globalData.tempOnboarding = null;

                // Redirect to home
                setTimeout(() => {
                    wx.reLaunch({ url: '/pages/home/index' });
                }, 1000);

            }

        } catch (err) {
            console.error('Initialization failed', err);
            this.setData({ statusText: '初始化失败，请重试' });
            wx.showToast({ title: '初始化失败', icon: 'none' });

            // Allow retry?
            setTimeout(() => {
                wx.navigateBack();
            }, 2000);
        }
    }
})
