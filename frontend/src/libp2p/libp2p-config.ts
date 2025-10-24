import { createLibp2p, Libp2p } from 'libp2p';
import { webRTC } from '@libp2p/webrtc';

/**
 * Creates and configures a libp2p node for the browser frontend
 * Features:
 * - WebRTC transport for browser-to-browser communication
 * - Basic peer discovery and routing
 */
export async function createLibp2pNode(): Promise<Libp2p> {
  const node = await createLibp2p({
    addresses: {
      listen: ['/webrtc']
    },
    transports: [
      webRTC({
        // WebRTC configuration for browser
        rtcConfiguration: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' }
          ]
        }
      })
    ]
  });

  // Set up event listeners for debugging
  node.addEventListener('peer:connect', (event) => {
    console.log(`[Frontend] Connected to peer: ${event.detail.toString()}`);
  });

  node.addEventListener('peer:disconnect', (event) => {
    console.log(`[Frontend] Disconnected from peer: ${event.detail.toString()}`);
  });

  node.addEventListener('peer:discovery', (event) => {
    console.log(`[Frontend] Peer discovered: ${event.detail.toString()}`);
  });

  return node;
}

/**
 * Connect to bootstrap server and discover peers
 */
export async function connectToBootstrap(node: Libp2p, bootstrapUrl: string = 'http://localhost:3001') {
  try {
    console.log('[Frontend] Connecting to bootstrap server...');
    
    // Fetch bootstrap peer info from server
    const response = await fetch(`${bootstrapUrl}/bootstrap-peers`);
    const data = await response.json();
    
    if (data.bootstrapNode) {
      const bootstrapPeerId = data.bootstrapNode.peerId;
      const bootstrapMultiaddrs = data.bootstrapNode.multiaddrs;
      
      console.log(`[Frontend] Bootstrap peer: ${bootstrapPeerId}`);
      
      // Connect to bootstrap peer
      for (const addr of bootstrapMultiaddrs) {
        try {
          await node.dial(addr);
          console.log(`[Frontend] Connected to bootstrap: ${addr}`);
          break;
        } catch (error) {
          console.warn(`[Frontend] Failed to connect to ${addr}:`, error);
        }
      }
    }
    
    // Register this peer with the bootstrap server
    await registerWithBootstrap(node, bootstrapUrl);
    
    console.log('[Frontend] Bootstrap connection established');
    
  } catch (error) {
    console.error('[Frontend] Failed to connect to bootstrap:', error);
  }
}

/**
 * Register this peer with the bootstrap server
 */
async function registerWithBootstrap(node: Libp2p, bootstrapUrl: string) {
  try {
    const peerInfo = {
      peerId: node.peerId.toString(),
      multiaddrs: node.getMultiaddrs().map(addr => addr.toString()),
      identityKey: new Uint8Array(32), // Placeholder - would be actual Signal identity key
      signedPrekey: new Uint8Array(32), // Placeholder
      signedPrekeySignature: new Uint8Array(64), // Placeholder
      oneTimePrekeys: [], // Placeholder
      lastSeen: Date.now(),
      connectionStatus: 'connected',
      connectionQuality: 'good',
      connectionCount: 1,
      capabilities: ['basic-chat']
    };

    const response = await fetch(`${bootstrapUrl}/register-peer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(peerInfo)
    });

    if (response.ok) {
      console.log('[Frontend] Successfully registered with bootstrap server');
    } else {
      console.warn('[Frontend] Failed to register with bootstrap server');
    }
  } catch (error) {
    console.error('[Frontend] Error registering with bootstrap:', error);
  }
}

/**
 * Subscribe to chat topic and handle messages
 */
export async function subscribeToChat(topic: string = 'p2p-chat-messages') {
  try {
    console.log(`[Frontend] Would subscribe to topic: ${topic}`);
    // TODO: Implement pubsub subscription when services are properly configured
    
  } catch (error) {
    console.error('[Frontend] Failed to subscribe to chat topic:', error);
  }
}

/**
 * Publish message to chat topic
 */
export async function publishMessage(topic: string) {
  try {
    console.log('[Frontend] Would publish message to topic:', topic);
    // TODO: Implement pubsub publishing when services are properly configured
  } catch (error) {
    console.error('[Frontend] Failed to publish message:', error);
  }
}