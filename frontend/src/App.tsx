import { useState, useEffect } from 'react';
import { ChatMessage, PeerInfo } from '@p2p-e2ee-chat/shared';
import { ChatWindow } from './components/ChatWindow';
import { PeerList } from './components/PeerList';

function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [peerId, setPeerId] = useState<string>('');
  const [isRegistered, setIsRegistered] = useState(false);
  const [sessionId] = useState<string>(() => `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
  const [registrationAttempts, setRegistrationAttempts] = useState(0);
  const [isRegistering, setIsRegistering] = useState(false);
  
  // Configurable backend URL for internet deployment
  const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

  useEffect(() => {
    initializeApp();

    // Poll for new messages from shared chat room every 2 seconds
    const messagePolling = setInterval(async () => {
      if (isConnected && peerId) {
            try {
              const response = await fetch(`${BACKEND_URL}/chatroom-messages`);
              const data = await response.json();

          if (data.messages && data.messages.length > 0) {
            // Update messages from shared chat room
            setMessages(prev => {
              const existingIds = new Set(prev.map(m => m.id));
              const newMessages = data.messages.filter((msg: ChatMessage) => !existingIds.has(msg.id));
              if (newMessages.length > 0) {
                console.log(`[App] Received ${newMessages.length} new messages from chat room`);
                return [...prev, ...newMessages];
              }
              return prev;
            });
          }
        } catch (error) {
          console.error('[App] Error polling for chat room messages:', error);
        }
      }
    }, 2000);

    // Poll for peer updates every 2 seconds for responsive updates
    const peerPolling = setInterval(async () => {
      if (isConnected && peerId) {
            try {
              const response = await fetch(`${BACKEND_URL}/bootstrap-peers`);
              const data = await response.json();

          if (data.peers && data.peers.length > 0) {
            // Update peers list - only show other peers
            const otherPeers = data.peers.filter((p: PeerInfo) => p.peerId !== peerId);
            setPeers(otherPeers);
            console.log(`[App] Found ${otherPeers.length} other peers`);
          }
        } catch (error) {
          console.error('[App] Error polling for peers:', error);
        }
      }
    }, 2000); // Every 2 seconds for responsive updates

    return () => {
      clearInterval(messagePolling);
      clearInterval(peerPolling);
    };
  }, [isConnected, peerId]);

  const initializeApp = async () => {
    try {
      console.log('[App] Initializing P2P E2EE Chat...');

      // Generate a unique peer ID with session ID
      const testPeerId = `peer-${sessionId}-${Date.now()}`;
      setPeerId(testPeerId);

      // Connect to bootstrap server
      await connectToBootstrap(testPeerId);

      setIsConnected(true);
      console.log('[App] App initialized successfully');

    } catch (error) {
      console.error('[App] Initialization failed:', error);
    }
  };

  const connectToBootstrap = async (peerId: string) => {
    try {
      console.log('[App] Connecting to bootstrap server...');

      // Register this peer with the bootstrap server first
      await registerWithBootstrap(peerId);

      console.log('[App] Bootstrap connection established');

    } catch (error) {
      console.error('[App] Failed to connect to bootstrap:', error);
    }
  };

  const registerWithBootstrap = async (peerId: string) => {
    if (isRegistered) {
      console.log('[App] Already registered, skipping...');
      return;
    }

    if (isRegistering) {
      console.log('[App] Registration in progress, skipping...');
      return;
    }

    // Prevent multiple registration attempts
    if (registrationAttempts >= 1) {
      console.log('[App] Registration already attempted, giving up...');
      return;
    }

    setIsRegistering(true);
    setRegistrationAttempts(prev => prev + 1);

    try {
      const peerInfo: PeerInfo = {
        peerId,
        multiaddrs: [`/ip4/127.0.0.1/tcp/0/webrtc`],
        identityKey: new Uint8Array(32), // Placeholder
        signedPrekey: new Uint8Array(32), // Placeholder
        signedPrekeySignature: new Uint8Array(64), // Placeholder
        oneTimePrekeys: [],
        lastSeen: Date.now(),
        connectionStatus: 'connected',
        connectionQuality: 'unknown',
        connectionCount: 1,
        capabilities: ['basic-chat']
      };

          const response = await fetch(`${BACKEND_URL}/register-peer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(peerInfo)
      });

      if (response.ok) {
        const data = await response.json();
        console.log('[App] Successfully registered with bootstrap server:', data.message);
        setIsRegistered(true);
        setIsRegistering(false);
        // Discover real peers after registration
        await discoverRealPeers();
        
        // Also start immediate peer discovery for faster updates
        setTimeout(() => {
          discoverRealPeers();
        }, 1000); // Check again after 1 second
      } else {
        const errorData = await response.json();
        console.warn('[App] Failed to register with bootstrap server:', errorData.error);
        setIsRegistering(false);
        if (response.status === 429) {
          console.log('[App] Too many peers, but continuing...');
          setIsRegistered(true); // Still mark as registered to prevent retries
        }
      }
    } catch (error) {
      console.error('[App] Error registering with bootstrap:', error);
      setIsRegistering(false);
    }
  };

  const discoverRealPeers = async () => {
        try {
          // Fetch real peers from backend
          const response = await fetch(`${BACKEND_URL}/bootstrap-peers`);
          const data = await response.json();
      
      if (data.peers && data.peers.length > 0) {
        // Filter out our own peer ID
        const otherPeers = data.peers.filter((p: PeerInfo) => p.peerId !== peerId);
        setPeers(otherPeers);
        console.log('[App] Discovered real peers:', otherPeers);
      } else {
        console.log('[App] No other peers discovered yet');
      }
    } catch (error) {
      console.error('[App] Error discovering peers:', error);
    }
  };

  const sendMessage = async (messageText: string) => {
    if (!messageText.trim()) return;

    const message: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: peerId,
      recipientId: 'chatroom', // Send to shared chat room
      encryptedContent: new TextEncoder().encode(messageText),
      timestamp: Date.now(),
      messageType: 'text'
    };

    // Add message to local state immediately for responsive UI
    setMessages(prev => [...prev, message]);
    
        // Send message to shared chat room via backend
        try {
          await fetch(`${BACKEND_URL}/chatroom-message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message,
          senderId: peerId
        })
      });
      
      console.log('[App] Message sent to chat room');
    } catch (error) {
      console.error('[App] Failed to send message to chat room:', error);
    }
  };

  const clearChatLogs = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/clear-chat-logs`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`[App] Cleared ${data.clearedCount} chat messages`);
        setMessages([]); // Clear local messages
      } else {
        console.error('[App] Failed to clear chat logs');
      }
    } catch (error) {
      console.error('[App] Error clearing chat logs:', error);
    }
  };

  return (
    <div className="app-container">
          <div className="app-header">
            <h1>screech</h1>
          </div>
      
      <div className="status-bar">
        <div className="status-item">
          <div className="status-label">Status</div>
          <div className="status-value" data-testid="connection-status">{isConnected ? 'Connected' : 'Disconnected'}</div>
        </div>
        <div className="status-item">
          <div className="status-label">Peer ID</div>
          <div className="status-value" data-testid="peer-id">{peerId}</div>
        </div>
        <div className="status-item">
          <div className="status-label">Peers</div>
          <div className="status-value" data-testid="peer-count">{peers.length}</div>
        </div>
        <div className="status-item">
          <button 
            className="clear-chat-button" 
            onClick={clearChatLogs}
            title="Clear all chat messages"
          >
            🧹 Clear Chat
          </button>
        </div>
      </div>

      <div className="main-content">
        {/* Peer List */}
        <div className="peer-list-container">
          <PeerList 
            peers={peers} 
            onPeerSelect={() => {}} 
          />
        </div>

        {/* Chat Area */}
        <div className="chat-container">
          <ChatWindow
            messages={messages}
            onSendMessage={sendMessage}
            isConnected={isConnected}
          />
        </div>
      </div>

      {/* Debug Info - REMOVED FOR PRODUCTION */}
    </div>
  );
}

export default App;