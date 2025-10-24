#!/usr/bin/env node

const { exec } = require('child_process');

console.log('🌐 Opening screech in browser...');

const url = 'http://localhost:5173';

// Try different commands based on OS
const commands = [
  `xdg-open ${url}`,  // Linux
  `open ${url}`,      // macOS
  `start ${url}`      // Windows
];

let commandIndex = 0;
const tryNextCommand = () => {
  if (commandIndex >= commands.length) {
    console.log(`❌ Could not open browser automatically. Please open: ${url}`);
    return;
  }
  
  exec(commands[commandIndex], (error) => {
    if (error) {
      commandIndex++;
      tryNextCommand();
    } else {
      console.log(`✅ Browser opened: ${url}`);
    }
  });
};

tryNextCommand();
