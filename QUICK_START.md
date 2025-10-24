# 🚀 Quick Start - screech

Get screech running with a single command!

## One-Command Startup

Choose any of these methods to start screech:

### Method 1: Node.js Script (Recommended)
```bash
npm start
```

### Method 2: Direct Node.js
```bash
node start-screech.js
```

### Method 3: Shell Script
```bash
./start-screech.sh
```

## What Happens

When you run any of the above commands, screech will:

1. ✅ **Check dependencies** - Install if needed
2. ✅ **Start backend** - Bootstrap server on port 3001
3. ✅ **Start frontend** - Development server on port 5173
4. ✅ **Open browser** - Automatically opens screech in your default browser
5. ✅ **Ready to chat** - Open multiple browser windows to test P2P chat!

## URLs

- **Frontend**: http://localhost:5173
- **Backend**: http://localhost:3001

## Testing Multi-Peer Chat

1. Run the startup script
2. Open multiple browser windows/tabs to http://localhost:5173
3. Send messages from any window
4. Watch them appear in all other windows!

## Stopping screech

Press `Ctrl+C` in the terminal to stop all services.

## Troubleshooting

- **Port conflicts**: The script will warn if ports 3001 or 5173 are in use
- **Dependencies**: Run `npm install` manually if the auto-install fails
- **Browser doesn't open**: Manually navigate to http://localhost:5173

---

**Enjoy your regal P2P E2EE chat experience! 👑**
