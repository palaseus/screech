import { createLibp2p, Libp2p } from 'libp2p';
import { tcp } from '@libp2p/tcp';

/**
 * Creates and configures a libp2p node for the backend bootstrap server
 * Features:
 * - TCP transport for server-to-server communication
 * - Basic peer discovery and routing
 */
export async function createLibp2pNode(): Promise<Libp2p> {
  const node = await createLibp2p({
    addresses: {
      listen: ['/ip4/0.0.0.0/tcp/0']
    },
    transports: [
      tcp()
    ]
  });

  // Set up event listeners for debugging
  node.addEventListener('peer:connect', (event) => {
    console.log(`[Backend] Peer connected: ${event.detail.toString()}`);
  });

  node.addEventListener('peer:disconnect', (event) => {
    console.log(`[Backend] Peer disconnected: ${event.detail.toString()}`);
  });

  node.addEventListener('peer:discovery', (event) => {
    console.log(`[Backend] Peer discovered: ${event.detail.toString()}`);
  });

  return node;
}

/**
 * Utility function to get peer information
 */
export function getPeerInfo(node: Libp2p) {
  return {
    peerId: node.peerId.toString(),
    multiaddrs: node.getMultiaddrs().map(addr => addr.toString()),
    protocols: node.getProtocols(),
    connections: node.getConnections().map(conn => ({
      remotePeer: conn.remotePeer.toString(),
      remoteAddr: conn.remoteAddr.toString(),
      timeline: conn.timeline
    }))
  };
}