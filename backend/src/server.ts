import express from 'express';
import cors from 'cors';
import { PeerInfo, ChatMessage } from '@p2p-e2ee-chat/shared';

const app = express();
const PORT = parseInt(process.env.PORT || '3001', 10) || 3001;
const HOST = process.env.HOST || '0.0.0.0'; // Listen on all interfaces for internet access

// Middleware
app.use(cors({
  origin: true, // Allow all origins for internet access
  credentials: true
}));
app.use(express.json());

// Add request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path} - ${req.ip}`);
  next();
});

// Store connected peers in memory
const connectedPeers = new Map<string, PeerInfo>();
const messageStore = new Map<string, ChatMessage[]>();
const sessionPeers = new Map<string, string>(); // sessionId -> peerId mapping

// Shared chat room messages
const chatRoomMessages: ChatMessage[] = [];

// Cleanup old peers every 30 seconds
setInterval(() => {
  const now = Date.now();
  const maxAge = 60000; // 1 minute
  
  for (const [peerId, peer] of connectedPeers.entries()) {
    if (now - peer.lastSeen > maxAge) {
      connectedPeers.delete(peerId);
      messageStore.delete(peerId);
      
      // Clean up session mapping
      const sessionMatch = peerId.match(/peer-session-([^-]+)-/);
      if (sessionMatch) {
        const sessionId = sessionMatch[1];
        sessionPeers.delete(sessionId);
      }
      
      console.log(`Cleaned up old peer: ${peerId}`);
    }
  }
}, 30000);

// Routes
app.get('/health', (req, res) => {
  try {
    res.json({ 
      status: 'healthy', 
      timestamp: Date.now(),
      peerCount: connectedPeers.size,
      message: 'P2P E2EE Chat Bootstrap Server'
    });
  } catch (error) {
    console.error('Health check error:', error);
    res.status(500).json({ 
      status: 'error', 
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: Date.now()
    });
  }
});

// Bootstrap peers endpoint - returns list of known peers
app.get('/bootstrap-peers', (req, res) => {
  const peers = Array.from(connectedPeers.values());
  res.json({
    peers,
    bootstrapNode: {
      peerId: 'bootstrap-server',
      multiaddrs: [`/ip4/127.0.0.1/tcp/${PORT}/http`]
    }
  });
});

// Register peer endpoint - allows peers to announce themselves
app.post('/register-peer', (req, res) => {
  const peerInfo: PeerInfo = req.body;
  
  if (!peerInfo.peerId) {
    return res.status(400).json({ error: 'Peer ID is required' });
  }

  // Extract session ID from peer ID (format: peer-session-{sessionId}-{timestamp})
  const sessionMatch = peerInfo.peerId.match(/peer-session-([^-]+)-/);
  const sessionId = sessionMatch ? sessionMatch[1] : null;

  // Check if peer already exists
  if (connectedPeers.has(peerInfo.peerId)) {
    // Update lastSeen for existing peer
    const existingPeer = connectedPeers.get(peerInfo.peerId)!;
    existingPeer.lastSeen = Date.now();
    connectedPeers.set(peerInfo.peerId, existingPeer);
    console.log(`Updated existing peer: ${peerInfo.peerId}`);
    return res.json({ success: true, peerCount: connectedPeers.size, message: 'Peer updated' });
  }

  // If session ID exists, check if this session already has a peer
  if (sessionId && sessionPeers.has(sessionId)) {
    const existingPeerId = sessionPeers.get(sessionId)!;
    console.log(`Rejecting peer ${peerInfo.peerId} - session ${sessionId} already has peer ${existingPeerId}`);
    return res.status(409).json({ error: 'Session already has a peer', existingPeerId });
  }

  // STRICT ENFORCEMENT: Only allow 2 peers total for testing
  if (connectedPeers.size >= 2) {
    console.log(`Rejecting peer ${peerInfo.peerId} - maximum 2 peers allowed for testing`);
    return res.status(429).json({ error: 'Maximum 2 peers allowed for testing', peerCount: connectedPeers.size });
  }

  // Limit to maximum 10 peers for testing
  if (connectedPeers.size >= 10) {
    console.log(`Rejecting peer ${peerInfo.peerId} - too many peers (${connectedPeers.size})`);
    return res.status(429).json({ error: 'Too many peers', peerCount: connectedPeers.size });
  }

  connectedPeers.set(peerInfo.peerId, {
    ...peerInfo,
    lastSeen: Date.now()
  });

  // Track session -> peer mapping
  if (sessionId) {
    sessionPeers.set(sessionId, peerInfo.peerId);
  }

  // Initialize message store for this peer
  if (!messageStore.has(peerInfo.peerId)) {
    messageStore.set(peerInfo.peerId, []);
  }

  console.log(`Registered new peer: ${peerInfo.peerId} (total: ${connectedPeers.size})`);
  res.json({ success: true, peerCount: connectedPeers.size, message: 'Peer registered' });
});

// Broadcast message endpoint - distributes messages to all peers
app.post('/broadcast-message', (req, res) => {
  const { message, senderId, targetPeers } = req.body;
  
  if (!message || !senderId) {
    return res.status(400).json({ error: 'Message and senderId are required' });
  }

  console.log(`Broadcasting message from ${senderId} to peers:`, targetPeers);

  const chatMessage: ChatMessage = message;
  let propagatedCount = 0;

  // Store message for each target peer (including sender for UI consistency)
  targetPeers.forEach((peerId: string) => {
    console.log(`Storing message for peer: ${peerId}`);
    const peerMessages = messageStore.get(peerId) || [];
    peerMessages.push(chatMessage);
    messageStore.set(peerId, peerMessages);
    propagatedCount++;
  });

  console.log(`Broadcasted message ${chatMessage.id} to ${propagatedCount} peers`);
  res.json({ 
    success: true, 
    propagatedCount,
    messageId: chatMessage.id 
  });
});

// Get messages for a peer
app.get('/peer/:peerId/messages', (req, res) => {
  const { peerId } = req.params;
  const messages = messageStore.get(peerId) || [];
  
  res.json({ messages });
});

// Clear messages for a peer (after they've been delivered)
app.delete('/peer/:peerId/messages', (req, res) => {
  const { peerId } = req.params;
  messageStore.set(peerId, []);
  
  res.json({ success: true });
});

// Get peer's prekey bundle
app.get('/peer/:peerId/prekey-bundle', (req, res) => {
  const { peerId } = req.params;
  const peer = connectedPeers.get(peerId);

  if (!peer) {
    return res.status(404).json({ error: 'Peer not found' });
  }

  // Return prekey bundle (simplified for MVP)
  res.json({
    identityKey: Array.from(peer.identityKey),
    signedPrekey: Array.from(peer.signedPrekey),
    signedPrekeySignature: Array.from(peer.signedPrekeySignature),
    oneTimePrekeys: peer.oneTimePrekeys.map(key => Array.from(key))
  });
});

// Clear all peers (for testing)
app.delete('/clear-all-peers', (req, res) => {
  const count = connectedPeers.size;
  connectedPeers.clear();
  messageStore.clear();
  sessionPeers.clear();
  chatRoomMessages.length = 0; // Clear chat room messages
  console.log(`Cleared ${count} peers and all sessions`);
  res.json({ success: true, clearedCount: count });
});

// Chat room endpoints
// Send message to shared chat room
app.post('/chatroom-message', (req, res) => {
  const { message, senderId } = req.body;
  
  if (!message || !senderId) {
    return res.status(400).json({ error: 'Message and senderId are required' });
  }

  const chatMessage: ChatMessage = message;
  
  // Add message to shared chat room
  chatRoomMessages.push(chatMessage);
  
  // Convert encryptedContent to Uint8Array for decoding
  let content;
  if (Array.isArray(chatMessage.encryptedContent)) {
    content = new Uint8Array(chatMessage.encryptedContent);
  } else if (chatMessage.encryptedContent && typeof chatMessage.encryptedContent === 'object') {
    // Handle case where it's an object with numeric keys (from JSON serialization)
    content = new Uint8Array(Object.values(chatMessage.encryptedContent));
  } else {
    content = chatMessage.encryptedContent;
  }
  console.log(`Chat room message from ${senderId}: ${new TextDecoder().decode(content)}`);
  res.json({ 
    success: true, 
    messageId: chatMessage.id,
    totalMessages: chatRoomMessages.length
  });
});

// Get all messages from shared chat room
app.get('/chatroom-messages', (req, res) => {
  res.json({ 
    messages: chatRoomMessages,
    totalCount: chatRoomMessages.length
  });
});

// Clear chat room messages only
app.delete('/clear-chat-logs', (req, res) => {
  const messageCount = chatRoomMessages.length;
  chatRoomMessages.length = 0; // Clear chat room messages
  console.log(`Cleared ${messageCount} chat messages`);
  res.json({ 
    success: true, 
    clearedCount: messageCount,
    message: 'Chat logs cleared successfully'
  });
});

// Start server
app.listen(PORT, HOST, () => {
  console.log(`Bootstrap server running on http://${HOST}:${PORT}`);
  console.log(`🌐 Internet accessible at: http://YOUR_PUBLIC_IP:${PORT}`);
  console.log('Available endpoints:');
  console.log('  GET  /health - Health check');
  console.log('  GET  /bootstrap-peers - Get known peers');
  console.log('  POST /register-peer - Register new peer');
  console.log('  POST /broadcast-message - Broadcast message to peers');
  console.log('  GET  /peer/:peerId/messages - Get messages for peer');
  console.log('  DELETE /peer/:peerId/messages - Clear messages for peer');
  console.log('  GET  /peer/:peerId/prekey-bundle - Get peer\'s prekey bundle');
  console.log('  POST /chatroom-message - Send message to shared chat room');
  console.log('  GET  /chatroom-messages - Get all chat room messages');
  console.log('  DELETE /clear-chat-logs - Clear chat room messages only');
  console.log('  DELETE /clear-all-peers - Clear all registered peers (for testing)');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  process.exit(0);
});