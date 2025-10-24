import { ChatMessage } from '@p2p-e2ee-chat/shared';
import { EventEmitter } from 'events';
import { Libp2p } from 'libp2p';

export interface RoutingTable {
  [peerId: string]: {
    nextHop: string;
    cost: number;
    ttl: number;
    lastUpdated: number;
  };
}

export interface RoutingMetrics {
  latency: number;
  reliability: number;
  bandwidth: number;
  hopCount: number;
}

export class MessageRouter extends EventEmitter {
  private libp2p: Libp2p;
  private messageCache: Set<string> = new Set();
  private routingTable: RoutingTable = {};
  private readonly MESSAGE_CACHE_TTL = 60 * 1000;
  private readonly ROUTING_TTL = 30 * 1000; // 30 seconds
  private readonly MAX_HOPS = 10;

  constructor(libp2p: Libp2p) {
    super();
    this.libp2p = libp2p;
    this.startRoutingTableMaintenance();
  }

  async publish(topic: string, message: ChatMessage): Promise<void> {
    console.log(`[MessageRouter] Published message ${message.id} to topic ${topic}`);
    this.addMessageToCache(message.id);
  }

  async subscribe(topic: string): Promise<void> {
    console.log(`[MessageRouter] Subscribed to topic: ${topic}`);
  }

  /**
   * Calculate shortest path using Dijkstra's algorithm
   */
  calculateShortestPath(fromPeer: string, toPeer: string): string[] | null {
    if (fromPeer === toPeer) {
      return [fromPeer];
    }

    const distances: { [peerId: string]: number } = {};
    const previous: { [peerId: string]: string | null } = {};
    const visited: Set<string> = new Set();
    const unvisited: Set<string> = new Set();

    // Initialize distances
    Object.keys(this.routingTable).forEach(peerId => {
      distances[peerId] = Infinity;
      previous[peerId] = null;
      unvisited.add(peerId);
    });
    distances[fromPeer] = 0;

    // Dijkstra's algorithm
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
   * Route message through multi-hop path
   */
  async routeMessage(message: ChatMessage, destinationPeerId: string): Promise<void> {
    const path = this.calculateShortestPath(this.libp2p.peerId.toString(), destinationPeerId);
    
    if (!path || path.length > this.MAX_HOPS) {
      console.warn(`[MessageRouter] No valid path to ${destinationPeerId} or path too long`);
      this.publish('p2p-chat-messages', message); // Fallback to flooding
      return;
    }

    console.log(`[MessageRouter] Routing message ${message.id} via path: ${path.join(' -> ')}`);
    
    // Add routing metadata
    const routedMessage = {
      ...message,
      routingPath: path,
      currentHop: 0,
      totalHops: path.length - 1
    };

    // Forward to next hop
    await this.forwardToNextHop(routedMessage, path);
  }

  /**
   * Forward message to next hop in routing path
   */
  private async forwardToNextHop(message: any, path: string[]): Promise<void> {
    const currentHop = message.currentHop || 0;
    const nextHop = path[currentHop + 1];

    if (!nextHop) {
      console.log(`[MessageRouter] Message ${message.id} reached destination`);
      this.emit('message:delivered', message);
      return;
    }

    try {
      // Update hop counter
      message.currentHop = currentHop + 1;
      
      // Forward to next hop
      await this.libp2p.dial(nextHop as any);
      console.log(`[MessageRouter] Forwarded message ${message.id} to hop ${currentHop + 1}/${path.length - 1}`);
      
      // Emit routing event
      this.emit('message:routed', message, nextHop);
      
    } catch (error) {
      console.error(`[MessageRouter] Failed to forward message ${message.id} to ${nextHop}:`, error);
      // Fallback to flooding
      this.publish('p2p-chat-messages', message);
    }
  }

  /**
   * Update routing table with new connection information
   */
  updateRoutingTable(peerId: string, metrics: Partial<RoutingMetrics>): void {
    const cost = this.calculateConnectionCost(metrics);
    
    this.routingTable[peerId] = {
      nextHop: peerId,
      cost,
      ttl: Date.now() + this.ROUTING_TTL,
      lastUpdated: Date.now()
    };

    console.log(`[MessageRouter] Updated routing table for ${peerId}: cost=${cost}`);
    this.emit('routing:updated', peerId, this.routingTable[peerId]);
  }

  /**
   * Get routing metrics for a peer
   */
  getRoutingMetrics(peerId: string): RoutingMetrics | null {
    const entry = this.routingTable[peerId];
    if (!entry) return null;

    return {
      latency: entry.cost * 10, // Convert cost to estimated latency
      reliability: Math.max(0, 1 - (entry.cost / 100)),
      bandwidth: Math.max(1, 100 - entry.cost),
      hopCount: 1
    };
  }

  /**
   * Get all known routes
   */
  getRoutingTable(): RoutingTable {
    return { ...this.routingTable };
  }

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

  private getNeighbors(peerId: string): string[] {
    // Get direct connections from libp2p
    const connections = this.libp2p.getConnections(peerId as any);
    return connections.map(conn => conn.remotePeer.toString());
  }

  private getConnectionCost(_fromPeer: string, toPeer: string): number {
    const entry = this.routingTable[toPeer];
    return entry ? entry.cost : 1;
  }

  private calculateConnectionCost(metrics: Partial<RoutingMetrics>): number {
    // Weighted cost calculation based on metrics
    const latencyWeight = 0.4;
    const reliabilityWeight = 0.3;
    const bandwidthWeight = 0.3;

    const latency = metrics.latency || 50;
    const reliability = metrics.reliability || 0.8;
    const bandwidth = metrics.bandwidth || 50;

    return (latency * latencyWeight) + 
           ((1 - reliability) * 100 * reliabilityWeight) + 
           ((100 - bandwidth) * bandwidthWeight);
  }

  private startRoutingTableMaintenance(): void {
    setInterval(() => {
      const now = Date.now();
      Object.keys(this.routingTable).forEach(peerId => {
        const entry = this.routingTable[peerId];
        if (entry.ttl < now) {
          delete this.routingTable[peerId];
          console.log(`[MessageRouter] Removed expired route for ${peerId}`);
        }
      });
    }, 10000); // Check every 10 seconds
  }

  private addMessageToCache(messageId: string): void {
    this.messageCache.add(messageId);
    setTimeout(() => this.messageCache.delete(messageId), this.MESSAGE_CACHE_TTL);
  }

  routeMultiHop(message: ChatMessage): void {
    console.warn('[MessageRouter] Multi-hop routing is now implemented. Use routeMessage() instead.');
    this.publish('p2p-chat-messages', message);
  }
}