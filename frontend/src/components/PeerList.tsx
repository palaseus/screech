import React from 'react';
import { PeerInfo } from '@p2p-e2ee-chat/shared';

interface PeerListProps {
  peers: PeerInfo[];
  onPeerSelect?: (peer: PeerInfo) => void;
}

export const PeerList: React.FC<PeerListProps> = ({ peers, onPeerSelect }) => {
  const getStatusClass = (status: string) => {
    switch (status) {
      case 'connected': return 'connected';
      case 'connecting': return 'connecting';
      case 'disconnected': return 'disconnected';
      default: return 'unknown';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'connected': return '🟢 Connected';
      case 'connecting': return '🟡 Connecting';
      case 'disconnected': return '🔴 Disconnected';
      default: return '⚪ Unknown';
    }
  };

  return (
    <div className="peer-list">
      <h3>Connected Peers ({peers.length})</h3>
      <div className="peers-container">
        {peers.length === 0 ? (
          <div className="no-peers">
            <p>No peers connected</p>
          </div>
        ) : (
          peers.map((peer, index) => (
            <div 
              key={peer.peerId || index} 
              className="peer-item"
              onClick={() => onPeerSelect?.(peer)}
            >
              <div className="peer-info">
                <div className="peer-id">
                  {peer.peerId ? peer.peerId.substring(0, 12) + '...' : `Peer ${index + 1}`}
                </div>
                <div 
                  className={`peer-status ${getStatusClass(peer.connectionStatus)}`}
                >
                  {getStatusText(peer.connectionStatus)}
                </div>
              </div>
              {peer.latency && (
                <div className="peer-latency">
                  {peer.latency}ms
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
