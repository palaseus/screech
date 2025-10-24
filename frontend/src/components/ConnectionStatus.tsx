import React, { useState, useEffect } from 'react';
import { Libp2p } from 'libp2p';

interface ConnectionStatusProps {
  node: Libp2p;
  peerManager?: any;
  topologyManager?: any;
  syncManager?: any;
}

interface ConnectionStats {
  meshStatus: 'connected' | 'partitioned' | 'isolated';
  activePeerCount: number;
  syncProgress: number;
  networkHealth: 'excellent' | 'good' | 'fair' | 'poor';
  lastUpdate: number;
}

/**
 * Connection Status Component
 * 
 * Features:
 * - Show mesh status (connected, partitioned, isolated)
 * - Display active peer count
 * - Show sync progress
 * - Network health indicator
 * - Real-time updates
 */
export const ConnectionStatus: React.FC<ConnectionStatusProps> = ({
  node,
  peerManager,
  topologyManager,
  syncManager
}) => {
  const [connectionStats, setConnectionStats] = useState<ConnectionStats>({
    meshStatus: 'isolated',
    activePeerCount: 0,
    syncProgress: 0,
    networkHealth: 'poor',
    lastUpdate: Date.now()
  });

  useEffect(() => {
    const updateStats = () => {
      const connections = node.getConnections();
      const activePeerCount = connections.length;
      
      // Determine mesh status
      let meshStatus: 'connected' | 'partitioned' | 'isolated' = 'isolated';
      if (activePeerCount > 0) {
        if (topologyManager) {
          const partitions = topologyManager.getPartitions();
          if (partitions.length === 1) {
            meshStatus = 'connected';
          } else {
            meshStatus = 'partitioned';
          }
        } else {
          meshStatus = 'connected';
        }
      }

      // Calculate sync progress
      let syncProgress = 0;
      if (syncManager) {
        const syncStats = syncManager.getSyncStats();
        if (!syncStats.isOffline) {
          syncProgress = 100;
        } else {
          syncProgress = Math.max(0, 100 - (syncStats.offlineDuration / 1000));
        }
      }

      // Determine network health
      let networkHealth: 'excellent' | 'good' | 'fair' | 'poor' = 'poor';
      if (activePeerCount >= 5) {
        networkHealth = 'excellent';
      } else if (activePeerCount >= 3) {
        networkHealth = 'good';
      } else if (activePeerCount >= 1) {
        networkHealth = 'fair';
      }

      setConnectionStats({
        meshStatus,
        activePeerCount,
        syncProgress,
        networkHealth,
        lastUpdate: Date.now()
      });
    };

    updateStats();
    const interval = setInterval(updateStats, 1000);

    return () => clearInterval(interval);
  }, [node, peerManager, topologyManager, syncManager]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'connected':
      case 'excellent':
        return '#28a745';
      case 'partitioned':
      case 'good':
        return '#ffc107';
      case 'fair':
        return '#fd7e14';
      case 'isolated':
      case 'poor':
        return '#dc3545';
      default:
        return '#6c757d';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'connected':
        return '🟢';
      case 'partitioned':
        return '🟡';
      case 'isolated':
        return '🔴';
      case 'excellent':
        return '🟢';
      case 'good':
        return '🟡';
      case 'fair':
        return '🟠';
      case 'poor':
        return '🔴';
      default:
        return '⚪';
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: '10px',
      left: '10px',
      backgroundColor: 'white',
      border: '1px solid #dee2e6',
      borderRadius: '8px',
      padding: '15px',
      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
      zIndex: 1000,
      minWidth: '250px'
    }}>
      <h4 style={{ margin: '0 0 10px 0', fontSize: '16px' }}>Network Status</h4>
      
      {/* Mesh Status */}
      <div style={{ marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '5px' }}>
          <span style={{ marginRight: '8px' }}>{getStatusIcon(connectionStats.meshStatus)}</span>
          <strong>Mesh Status:</strong>
        </div>
        <div style={{ 
          marginLeft: '26px', 
          color: getStatusColor(connectionStats.meshStatus),
          textTransform: 'capitalize',
          fontWeight: 'bold'
        }}>
          {connectionStats.meshStatus}
        </div>
      </div>

      {/* Active Peers */}
      <div style={{ marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '5px' }}>
          <span style={{ marginRight: '8px' }}>👥</span>
          <strong>Active Peers:</strong>
        </div>
        <div style={{ marginLeft: '26px' }}>
          {connectionStats.activePeerCount} connected
        </div>
      </div>

      {/* Sync Progress */}
      <div style={{ marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '5px' }}>
          <span style={{ marginRight: '8px' }}>🔄</span>
          <strong>Sync Status:</strong>
        </div>
        <div style={{ marginLeft: '26px' }}>
          <div style={{ 
            width: '100%', 
            height: '8px', 
            backgroundColor: '#e9ecef', 
            borderRadius: '4px',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${connectionStats.syncProgress}%`,
              height: '100%',
              backgroundColor: getStatusColor(connectionStats.syncProgress === 100 ? 'excellent' : 'fair'),
              transition: 'width 0.3s ease'
            }} />
          </div>
          <div style={{ fontSize: '12px', color: '#6c757d', marginTop: '2px' }}>
            {connectionStats.syncProgress.toFixed(1)}% synced
          </div>
        </div>
      </div>

      {/* Network Health */}
      <div style={{ marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '5px' }}>
          <span style={{ marginRight: '8px' }}>{getStatusIcon(connectionStats.networkHealth)}</span>
          <strong>Network Health:</strong>
        </div>
        <div style={{ 
          marginLeft: '26px', 
          color: getStatusColor(connectionStats.networkHealth),
          textTransform: 'capitalize',
          fontWeight: 'bold'
        }}>
          {connectionStats.networkHealth}
        </div>
      </div>

      {/* Peer ID */}
      <div style={{ marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '5px' }}>
          <span style={{ marginRight: '8px' }}>🆔</span>
          <strong>Peer ID:</strong>
        </div>
        <div style={{ 
          marginLeft: '26px', 
          fontSize: '12px', 
          fontFamily: 'monospace',
          color: '#6c757d',
          wordBreak: 'break-all'
        }}>
          {node.peerId.toString().substring(0, 30)}...
        </div>
      </div>

      {/* Last Update */}
      <div style={{ fontSize: '10px', color: '#6c757d', textAlign: 'right' }}>
        Updated: {new Date(connectionStats.lastUpdate).toLocaleTimeString()}
      </div>

      {/* Additional Stats */}
      {peerManager && (
        <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #dee2e6' }}>
          <div style={{ fontSize: '12px', color: '#6c757d' }}>
            <div>Connecting: {peerManager.getConnectionStats().connectingPeers}</div>
            <div>Disconnected: {peerManager.getConnectionStats().disconnectedPeers}</div>
            <div>Avg Latency: {peerManager.getConnectionStats().averageLatency.toFixed(0)}ms</div>
          </div>
        </div>
      )}

      {/* Topology Stats */}
      {topologyManager && (
        <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #dee2e6' }}>
          <div style={{ fontSize: '12px', color: '#6c757d' }}>
            <div>Total Nodes: {topologyManager.getTopologyStats().totalNodes}</div>
            <div>Online Nodes: {topologyManager.getTopologyStats().onlineNodes}</div>
            <div>Partitions: {topologyManager.getTopologyStats().partitions}</div>
            <div>Network Diameter: {topologyManager.getTopologyStats().networkDiameter}</div>
          </div>
        </div>
      )}
    </div>
  );
};
