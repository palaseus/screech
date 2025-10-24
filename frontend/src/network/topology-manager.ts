import { Libp2p } from 'libp2p';
import { EventEmitter } from 'events';
import { RoutingMetrics } from '../messaging/message-router';

export interface ConnectionInfo {
  remotePeer: string;
  remoteAddr: string;
  established: number;
  direction: 'inbound' | 'outbound';
  metrics?: RoutingMetrics;
}

export interface RoutingPath {
  from: string;
  to: string;
  path: string[];
  cost: number;
  lastCalculated: number;
}

export class TopologyManager extends EventEmitter {
  private libp2p: Libp2p;
  private connections: Map<string, ConnectionInfo[]> = new Map();
  private routingPaths: Map<string, RoutingPath> = new Map();
  private readonly PATH_CACHE_TTL = 60 * 1000; // 1 minute

  constructor(libp2p: Libp2p) {
    super();
    this.libp2p = libp2p;
    this.libp2p.addEventListener('peer:connect', this.handlePeerConnect);
    this.libp2p.addEventListener('peer:disconnect', this.handlePeerDisconnect);
    this.startPathCalculation();
  }

  private handlePeerConnect = (evt: any) => {
    const remotePeerId = evt.detail.toString();
    console.log(`[TopologyManager] Peer connected: ${remotePeerId}`);
    
    // Measure connection metrics
    this.measureConnectionMetrics(remotePeerId);
    this.emit('topology:updated');
  };

  private handlePeerDisconnect = (evt: any) => {
    const remotePeerId = evt.detail.toString();
    console.log(`[TopologyManager] Peer disconnected: ${remotePeerId}`);
    
    // Remove cached paths involving this peer
    this.invalidatePaths(remotePeerId);
    this.emit('topology:updated');
  };

  /**
   * Measure connection metrics for routing optimization
   */
  private async measureConnectionMetrics(peerId: string): Promise<void> {
    try {
      const startTime = Date.now();
      
      // Simple ping measurement
      await this.libp2p.dial(peerId as any);
      const latency = Date.now() - startTime;
      
      // Estimate reliability based on connection success
      const reliability = 0.9; // Placeholder - would be calculated from history
      
      // Estimate bandwidth (placeholder)
      const bandwidth = 50; // Mbps placeholder
      
      const metrics: RoutingMetrics = {
        latency,
        reliability,
        bandwidth,
        hopCount: 1
      };

      this.updateConnectionMetrics(peerId, metrics);
      
    } catch (error) {
      console.warn(`[TopologyManager] Failed to measure metrics for ${peerId}:`, error);
    }
  }

  /**
   * Update connection metrics
   */
  updateConnectionMetrics(peerId: string, metrics: RoutingMetrics): void {
    const localPeerId = this.libp2p.peerId.toString();
    const peerConnections = this.connections.get(localPeerId) || [];
    
    const connection = peerConnections.find(conn => conn.remotePeer === peerId);
    if (connection) {
      connection.metrics = metrics;
      console.log(`[TopologyManager] Updated metrics for ${peerId}: latency=${metrics.latency}ms`);
    }
  }

  /**
   * Calculate shortest path between two peers
   */
  calculateShortestPath(fromPeer: string, toPeer: string): string[] | null {
    const pathKey = `${fromPeer}-${toPeer}`;
    const cached = this.routingPaths.get(pathKey);
    
    if (cached && (Date.now() - cached.lastCalculated) < this.PATH_CACHE_TTL) {
      return cached.path;
    }

    // Use Dijkstra's algorithm for path calculation
    const path = this.dijkstraShortestPath(fromPeer, toPeer);
    
    if (path) {
      const cost = this.calculatePathCost(path);
      this.routingPaths.set(pathKey, {
        from: fromPeer,
        to: toPeer,
        path,
        cost,
        lastCalculated: Date.now()
      });
    }

    return path;
  }

  /**
   * Dijkstra's algorithm implementation
   */
  private dijkstraShortestPath(fromPeer: string, toPeer: string): string[] | null {
    if (fromPeer === toPeer) {
      return [fromPeer];
    }

    const distances: { [peerId: string]: number } = {};
    const previous: { [peerId: string]: string | null } = {};
    const visited: Set<string> = new Set();
    const unvisited: Set<string> = new Set();

    // Initialize with all known peers
    const allPeers = this.getAllKnownPeers();
    allPeers.forEach(peerId => {
      distances[peerId] = Infinity;
      previous[peerId] = null;
      unvisited.add(peerId);
    });
    distances[fromPeer] = 0;

    while (unvisited.size > 0) {
      const current = this.getMinDistancePeer(unvisited, distances);
      if (current === null || distances[current] === Infinity) {
        break;
      }

      unvisited.delete(current);
      visited.add(current);

      // Update distances to neighbors
      const neighbors = this.getNeighbors(current);
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          const alt = distances[current] + this.getConnectionCost(current, neighbor);
          if (alt < distances[neighbor]) {
            distances[neighbor] = alt;
            previous[neighbor] = current;
          }
        }
      }
    }

    // Reconstruct path
    const path: string[] = [];
    let current: string | null = toPeer;
    while (current !== null) {
      path.unshift(current);
      current = previous[current];
    }

    return path.length > 1 && path[0] === fromPeer ? path : null;
  }

  /**
   * Calculate total cost of a path
   */
  private calculatePathCost(path: string[]): number {
    let totalCost = 0;
    for (let i = 0; i < path.length - 1; i++) {
      totalCost += this.getConnectionCost(path[i], path[i + 1]);
    }
    return totalCost;
  }

  /**
   * Get connection cost between two peers
   */
  private getConnectionCost(_fromPeer: string, toPeer: string): number {
    const localPeerId = this.libp2p.peerId.toString();
    const connections = this.connections.get(localPeerId) || [];
    
    const connection = connections.find(conn => conn.remotePeer === toPeer);
    if (connection?.metrics) {
      // Use latency as primary cost factor
      return connection.metrics.latency;
    }
    
    return 1; // Default cost
  }

  /**
   * Get all known peers in the network
   */
  private getAllKnownPeers(): string[] {
    const peers = new Set<string>();
    peers.add(this.libp2p.peerId.toString());
    
    this.connections.forEach((connections, peerId) => {
      peers.add(peerId);
      connections.forEach(conn => peers.add(conn.remotePeer));
    });
    
    return Array.from(peers);
  }

  /**
   * Get neighbors of a peer
   */
  private getNeighbors(peerId: string): string[] {
    const connections = this.connections.get(peerId) || [];
    return connections.map(conn => conn.remotePeer);
  }

  /**
   * Get minimum distance peer from unvisited set
   */
  private getMinDistancePeer(unvisited: Set<string>, distances: { [peerId: string]: number }): string | null {
    let minDistance = Infinity;
    let minPeer: string | null = null;

    for (const peerId of unvisited) {
      if (distances[peerId] < minDistance) {
        minDistance = distances[peerId];
        minPeer = peerId;
      }
    }

    return minPeer;
  }

  /**
   * Invalidate cached paths involving a specific peer
   */
  private invalidatePaths(peerId: string): void {
    const keysToDelete: string[] = [];
    
    this.routingPaths.forEach((path, key) => {
      if (path.path.includes(peerId)) {
        keysToDelete.push(key);
      }
    });
    
    keysToDelete.forEach(key => {
      this.routingPaths.delete(key);
      console.log(`[TopologyManager] Invalidated cached path: ${key}`);
    });
  }

  /**
   * Start periodic path calculation
   */
  private startPathCalculation(): void {
    setInterval(() => {
      // Recalculate paths for active connections
      const localPeerId = this.libp2p.peerId.toString();
      const connections = this.connections.get(localPeerId) || [];
      
      connections.forEach(conn => {
        const path = this.calculateShortestPath(localPeerId, conn.remotePeer);
        if (path) {
          console.log(`[TopologyManager] Recalculated path to ${conn.remotePeer}: ${path.join(' -> ')}`);
        }
      });
    }, 30000); // Every 30 seconds
  }

  addConnection(localPeerId: string, connection: ConnectionInfo) {
    if (!this.connections.has(localPeerId)) {
      this.connections.set(localPeerId, []);
    }
    const existing = this.connections.get(localPeerId)?.find(c => c.remotePeer === connection.remotePeer);
    if (!existing) {
      this.connections.get(localPeerId)?.push(connection);
      console.log(`[TopologyManager] Added connection: ${localPeerId} -> ${connection.remotePeer}`);
    }
  }

  removeConnection(localPeerId: string, remotePeerId: string) {
    const peerConnections = this.connections.get(localPeerId);
    if (peerConnections) {
      this.connections.set(localPeerId, peerConnections.filter(c => c.remotePeer !== remotePeerId));
      console.log(`[TopologyManager] Removed connection: ${localPeerId} -X-> ${remotePeerId}`);
    }
  }

  getConnectedPeers(peerId: string): ConnectionInfo[] {
    return this.connections.get(peerId) || [];
  }

  getNetworkTopology(): Map<string, ConnectionInfo[]> {
    return this.connections;
  }

  getShortestPath(fromPeer: string, toPeer: string): string[] | null {
    return this.calculateShortestPath(fromPeer, toPeer);
  }

  /**
   * Get routing statistics
   */
  getRoutingStats(): {
    totalPeers: number;
    totalConnections: number;
    averagePathLength: number;
    cachedPaths: number;
  } {
    const allPeers = this.getAllKnownPeers();
    const totalConnections = Array.from(this.connections.values()).reduce((sum, conns) => sum + conns.length, 0);
    
    let totalPathLength = 0;
    let pathCount = 0;
    
    this.routingPaths.forEach(path => {
      totalPathLength += path.path.length;
      pathCount++;
    });
    
    const averagePathLength = pathCount > 0 ? totalPathLength / pathCount : 0;
    
    return {
      totalPeers: allPeers.length,
      totalConnections,
      averagePathLength,
      cachedPaths: this.routingPaths.size
    };
  }
}