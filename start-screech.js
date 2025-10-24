#!/usr/bin/env node

const { spawn, exec } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('🚀 Starting screech - P2P E2EE Chat Application...\n');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// Check if we're in the right directory
if (!fs.existsSync('package.json') || !fs.existsSync('backend') || !fs.existsSync('frontend')) {
  log('❌ Error: Please run this script from the screech root directory', 'red');
  process.exit(1);
}

// Track running processes
const processes = [];

// Cleanup function
function cleanup() {
  log('\n🛑 Shutting down screech...', 'yellow');
  processes.forEach(proc => {
    if (proc && !proc.killed) {
      proc.kill('SIGTERM');
    }
  });
  process.exit(0);
}

// Handle process termination
process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);

// Function to check if port is in use
function checkPort(port) {
  return new Promise((resolve) => {
    const net = require('net');
    const server = net.createServer();
    server.listen(port, () => {
      server.once('close', () => resolve(false));
      server.close();
    });
    server.on('error', () => resolve(true));
  });
}

// Function to wait for a service to be ready
function waitForService(url, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const check = async () => {
      try {
        const response = await fetch(url);
        if (response.ok) {
          resolve();
          return;
        }
      } catch (error) {
        // Service not ready yet
      }
      
      if (Date.now() - startTime > timeout) {
        reject(new Error(`Service at ${url} did not start within ${timeout}ms`));
        return;
      }
      
      setTimeout(check, 1000);
    };
    check();
  });
}

// Main startup function
async function startScreech() {
  try {
    // Step 1: Install dependencies if needed
    log('📦 Checking dependencies...', 'blue');
    
    if (!fs.existsSync('node_modules') || !fs.existsSync('backend/node_modules') || !fs.existsSync('frontend/node_modules')) {
      log('📥 Installing dependencies...', 'yellow');
      const installProcess = spawn('npm', ['install'], { 
        stdio: 'inherit',
        shell: true 
      });
      
      await new Promise((resolve, reject) => {
        installProcess.on('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error(`npm install failed with code ${code}`));
        });
      });
      
      log('✅ Dependencies installed', 'green');
    } else {
      log('✅ Dependencies already installed', 'green');
    }

    // Step 2: Check if ports are available
    log('🔍 Checking port availability...', 'blue');
    
    const backendPort = 3001;
    const frontendPort = 5173;
    
    if (await checkPort(backendPort)) {
      log(`⚠️  Port ${backendPort} is in use. Attempting to use it anyway...`, 'yellow');
    }
    
    if (await checkPort(frontendPort)) {
      log(`⚠️  Port ${frontendPort} is in use. Attempting to use it anyway...`, 'yellow');
    }

    // Step 3: Start backend
    log('🔧 Starting backend server...', 'blue');
    const backendProcess = spawn('npm', ['run', 'dev'], {
      cwd: path.join(__dirname, 'backend'),
      stdio: 'pipe',
      shell: true
    });
    
    processes.push(backendProcess);
    
    // Log backend output
    backendProcess.stdout.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        log(`[Backend] ${output}`, 'cyan');
      }
    });
    
    backendProcess.stderr.on('data', (data) => {
      const output = data.toString().trim();
      if (output && !output.includes('DeprecationWarning')) {
        log(`[Backend Error] ${output}`, 'red');
      }
    });

    // Wait for backend to be ready
    log('⏳ Waiting for backend to start...', 'yellow');
    await waitForService(`http://localhost:${backendPort}/health`);
    log('✅ Backend is ready', 'green');

    // Step 4: Start frontend
    log('🎨 Starting frontend development server...', 'blue');
    const frontendProcess = spawn('npm', ['run', 'dev'], {
      cwd: path.join(__dirname, 'frontend'),
      stdio: 'pipe',
      shell: true
    });
    
    processes.push(frontendProcess);
    
    // Log frontend output
    frontendProcess.stdout.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        log(`[Frontend] ${output}`, 'magenta');
      }
    });
    
    frontendProcess.stderr.on('data', (data) => {
      const output = data.toString().trim();
      if (output && !output.includes('DeprecationWarning')) {
        log(`[Frontend Error] ${output}`, 'red');
      }
    });

    // Wait for frontend to be ready
    log('⏳ Waiting for frontend to start...', 'yellow');
    await waitForService(`http://localhost:${frontendPort}`);
    log('✅ Frontend is ready', 'green');

    // Step 5: Open browser
    log('🌐 Opening browser...', 'blue');
    
    const openBrowser = () => {
      const { exec } = require('child_process');
      const url = `http://localhost:${frontendPort}`;
      
      // Try different commands based on OS
      const commands = [
        `xdg-open ${url}`,  // Linux
        `open ${url}`,      // macOS
        `start ${url}`      // Windows
      ];
      
      let commandIndex = 0;
      const tryNextCommand = () => {
        if (commandIndex >= commands.length) {
          log(`❌ Could not open browser automatically. Please open: ${url}`, 'red');
          return;
        }
        
        exec(commands[commandIndex], (error) => {
          if (error) {
            commandIndex++;
            tryNextCommand();
          } else {
            log(`✅ Browser opened: ${url}`, 'green');
          }
        });
      };
      
      tryNextCommand();
    };
    
    // Wait a moment for frontend to fully load, then open browser
    setTimeout(openBrowser, 2000);

    // Step 6: Display success message
    log('\n🎉 screech is now running!', 'green');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'bright');
    log('📱 Frontend: http://localhost:5173', 'bright');
    log('🔧 Backend:  http://localhost:3001', 'bright');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'bright');
    log('💡 Open multiple browser windows to test peer-to-peer chat!', 'yellow');
    log('🛑 Press Ctrl+C to stop screech', 'yellow');
    log('');

    // Keep the script running
    process.stdin.resume();

  } catch (error) {
    log(`❌ Error starting screech: ${error.message}`, 'red');
    cleanup();
    process.exit(1);
  }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  log(`❌ Uncaught Exception: ${error.message}`, 'red');
  cleanup();
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  log(`❌ Unhandled Rejection at: ${promise}, reason: ${reason}`, 'red');
  cleanup();
  process.exit(1);
});

// Start the application
startScreech();
