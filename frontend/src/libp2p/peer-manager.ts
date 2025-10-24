import { Libp2p } from 'libp2p';
import { PeerInfo } from './peer-discovery';
import { EventEmitter } from 'events';

export class PeerManager extends EventEmitter {
  private libp2p: Libp2p;
  private peers: Map<string, PeerInfo> = new Map();
  private reconnectionAttempts: Map<string, number> = new Map();

  constructor(libp2p: Libp2p) {
    super();
    this.libp2p = libp2p;
    this.libp2p.addEventListener('peer:connect', this.handlePeerConnect);
    this.libp2p.addEventListener('peer:disconnect', this.handlePeerDisconnect);
  }

  addPeer(peerInfo: PeerInfo) {
    if (!this.peers.has(peerInfo.peerId)) {
      this.peers.set(peerInfo.peerId, { ...peerInfo, connectionStatus: 'discovered' });
      this.emit('peer:added', peerInfo);
    }
  }

  updatePeerStatus(peerId: string, status: 'discovered' | 'connecting' | 'connected' | 'disconnected', updates?: Partial<PeerInfo>) {
    const peer = this.peers.get(peerId);
    if (peer) {
      Object.assign(peer, updates, { connectionStatus: status, lastSeen: Date.now() });
      this.emit('peer:updated', peer);
    }
  }

  getPeer(peerId: string): PeerInfo | undefined {
    return this.peers.get(peerId);
  }

  getAllPeers(): PeerInfo[] {
    return Array.from(this.peers.values());
  }

  private handlePeerConnect = (evt: any) => {
    const peerId = evt.detail.toString();
    console.log(`[PeerManager] Peer connected: ${peerId}`);
    this.updatePeerStatus(peerId, 'connected', { connectionCount: (this.getPeer(peerId)?.connectionCount || 0) + 1 });
    this.reconnectionAttempts.delete(peerId);
  };

  private handlePeerDisconnect = (evt: any) => {
    const peerId = evt.detail.toString();
    console.log(`[PeerManager] Peer disconnected: ${peerId}`);
    this.updatePeerStatus(peerId, 'disconnected');
    this.attemptReconnect(peerId);
  };

  private attemptReconnect(peerId: string) {
    const attempts = (this.reconnectionAttempts.get(peerId) || 0) + 1;
    this.reconnectionAttempts.set(peerId, attempts);
    const delay = Math.min(1000 * (2 ** attempts), 60000);
    console.log(`[PeerManager] Attempting to reconnect to ${peerId} in ${delay / 1000}s (attempt ${attempts})`);

    setTimeout(async () => {
      const peer = this.getPeer(peerId);
      if (peer && peer.connectionStatus === 'disconnected') {
        try {
          this.updatePeerStatus(peerId, 'connecting');
          // TODO: Implement actual reconnection logic
          console.log(`[PeerManager] Would reconnect to ${peerId}`);
        } catch (error) {
          console.error(`[PeerManager] Error during reconnection attempt for ${peerId}:`, error);
          this.attemptReconnect(peerId);
        }
      }
    }, delay);
  }
}