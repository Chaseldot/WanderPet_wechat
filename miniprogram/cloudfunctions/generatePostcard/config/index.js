
// Main AIGC Configuration
const apiConfig = require('./api');

module.exports = {
    // Current Active Providers
    active: {
        text: 'deepseek_sdk', // Options: 'deepseek_sdk', 'mock'
        image: 'volc_ark'     // Options: 'volc_ark', 'nano', 'mock'
    },

    // Provider Settings
    providers: {
        text: {
            deepseek: require('../lib/providers/text/deepseek_sdk'),
            mock: require('../lib/providers/text/mock')
        },
        image: {
            volc_ark: require('../lib/providers/image/volc_ark'),
            nano: require('../lib/providers/image/nano'),
            mock: require('../lib/providers/image/mock')
        },
        ...apiConfig,
        mock: {
            textDelay: 500,
            imageDelay: 2000
        }
    }
};
