const gameContent = require('./gameContent');
const fs = require('fs');
const path = require('path');
fs.writeFileSync(path.join(__dirname, 'temp_payload.json'), JSON.stringify(gameContent));
console.log('Done');
