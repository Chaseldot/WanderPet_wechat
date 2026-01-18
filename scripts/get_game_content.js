const fs = require('fs');
const path = require('path');

// 1. Load the game content
// Resolve path relative to this script
const contentPath = path.resolve(__dirname, '../miniprogram/data/gameContent.js');
const gameContent = require(contentPath);

// 2. Prepare the payload
// JSON.stringify to ensure it is clean data, though mcp tool handles object.
// But we just want to print it to stdout so the agent can read it, 
// OR simpler: use the mcp tool directly? 
// No, I can't import mcp tools in this node script.
// I will just print the JSON to stdout, and the agent will capture it.
// 3. Write to file
const outputPath = path.resolve(__dirname, '../temp_config_payload.json');
fs.writeFileSync(outputPath, JSON.stringify(gameContent));
console.log('Payload written to ' + outputPath);
