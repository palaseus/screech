import { PeerManager } from '../libp2p/peer-manager';
import { NetworkConfig } from '../../../shared/network-config';
import { CRDTManager, CRDTChange } from './crdt-manager';
import { MessageLog } from './message-log';
import { EventEmitter } from 'events';

export interface SyncRequest {
  peerId: string;
  fromVersion: number;
  timestamp: number;
  requestId: string;
}

export interface SyncResponse {
  peerId: string;
  changes: CRDTChange[];
  version: number;
  requestId: string;
}

export interface SyncStatus {
  isActive: boolean;
  lastSync: number;
  peersSynced: number;
  changesExchanged: number;
  conflictsResolved: number;
}

export class SyncManager extends EventEmitter {
  private peerManager: PeerManager;
  private config: NetworkConfig;
  private crdtManager: CRDTManager;
  private messageLog: MessageLog;
  private syncInterval: any;
  private syncStatus: SyncStatus;
  private pendingSyncRequests: Map<string, SyncRequest> = new Map();
  private syncHistory: Map<string, number> = new Map(); // peerId -> last synced version

  constructor(peerManager: PeerManager, config: NetworkConfig, crdtManager: CRDTManager, messageLog: MessageLog) {
    super();
    this.peerManager = peerManager;
    this.config = config;
    this.crdtManager = crdtManager;
    this.messageLog = messageLog;
    
    this.syncStatus = {
      isActive: false,
      lastSync: 0,
      peersSynced: 0,
      changesExchanged: 0,
      conflictsResolved: 0
    };

    this.setupEventListeners();
  }

  /**
   * Start the sync manager
   */
  start(): void {
    console.log('[SyncManager] Starting sync manager...');
    this.syncStatus.isActive = true;
    
    this.syncInterval = setInterval(() => {
      this.performSync();
    }, this.config.sync.interval);

    this.emit('sync:started');
  }

  /**
   * Stop the sync manager
   */
  stop(): void {
    console.log('[SyncManager] Stopping sync manager...');
    this.syncStatus.isActive = false;
    
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }

    this.emit('sync:stopped');
  }

  /**
   * Perform synchronization with connected peers
   */
  private async performSync(): Promise<void> {
    const connectedPeers = this.peerManager.getAllPeers().filter(p => p.connectionStatus === 'connected');
    
    if (connectedPeers.length === 0) {
      return;
    }

    console.log(`[SyncManager] Starting sync with ${connectedPeers.length} peers`);

    for (const peer of connectedPeers) {
      try {
        await this.syncWithPeer(peer.peerId);
      } catch (error) {
        console.error(`[SyncManager] Failed to sync with ${peer.peerId}:`, error);
      }
    }

    this.syncStatus.lastSync = Date.now();
    this.emit('sync:completed', this.syncStatus);
  }

  /**
   * Sync with a specific peer
   */
  private async syncWithPeer(peerId: string): Promise<void> {
    const lastSyncedVersion = this.syncHistory.get(peerId) || 0;
    const currentVersion = this.crdtManager.getDocumentVersion();

    // Only sync if we have new changes
    if (currentVersion <= lastSyncedVersion) {
      return;
    }

    // Create sync request
    const syncRequest: SyncRequest = {
      peerId,
      fromVersion: lastSyncedVersion,
      timestamp: Date.now(),
      requestId: `sync-${Date.now()}-${peerId}`
    };

    this.pendingSyncRequests.set(syncRequest.requestId, syncRequest);

    // Get changes since last sync
    const changes = this.crdtManager.getChangesSince(lastSyncedVersion);
    
    if (changes.length > 0) {
      console.log(`[SyncManager] Sending ${changes.length} changes to ${peerId}`);
      
      // Send changes to peer (this would be implemented with actual P2P communication)
      await this.sendSyncRequest(syncRequest, changes);
      
      // Update sync history
      this.syncHistory.set(peerId, currentVersion);
      this.syncStatus.peersSynced++;
      this.syncStatus.changesExchanged += changes.length;
    }
  }

  /**
   * Handle incoming sync request
   */
  async handleSyncRequest(request: SyncRequest, changes: CRDTChange[]): Promise<SyncResponse> {
    console.log(`[SyncManager] Handling sync request from ${request.peerId}`);

    try {
      // Merge incoming changes
      const mergeResult = this.crdtManager.mergeChanges(changes);
      
      if (mergeResult.conflicts.length > 0) {
        console.warn(`[SyncManager] Resolved ${mergeResult.conflicts.length} conflicts`);
        this.syncStatus.conflictsResolved += mergeResult.conflicts.length;
      }

      // Update message log with new messages
      const newMessages = mergeResult.mergedDocument.messages.filter(msg => 
        !this.messageLog.getMessages().some(existing => existing.message.id === msg.id)
      );

      for (const message of newMessages) {
        await this.messageLog.addMessage(message);
      }

      // Prepare response with our changes
      const ourChanges = this.crdtManager.getChangesSince(request.fromVersion);
      
      const response: SyncResponse = {
        peerId: request.peerId,
        changes: ourChanges,
        version: this.crdtManager.getDocumentVersion(),
        requestId: request.requestId
      };

      this.emit('sync:request-handled', request, response);
      return response;

    } catch (error) {
      console.error(`[SyncManager] Failed to handle sync request from ${request.peerId}:`, error);
      throw error;
    }
  }

  /**
   * Handle incoming sync response
   */
  async handleSyncResponse(response: SyncResponse): Promise<void> {
    console.log(`[SyncManager] Handling sync response from ${response.peerId}`);

    try {
      // Merge incoming changes
      const mergeResult = this.crdtManager.mergeChanges(response.changes);
      
      if (mergeResult.conflicts.length > 0) {
        console.warn(`[SyncManager] Resolved ${mergeResult.conflicts.length} conflicts`);
        this.syncStatus.conflictsResolved += mergeResult.conflicts.length;
      }

      // Update message log with new messages
      const newMessages = mergeResult.mergedDocument.messages.filter(msg => 
        !this.messageLog.getMessages().some(existing => existing.message.id === msg.id)
      );

      for (const message of newMessages) {
        await this.messageLog.addMessage(message);
      }

      // Update sync history
      this.syncHistory.set(response.peerId, response.version);
      this.syncStatus.changesExchanged += response.changes.length;

      this.emit('sync:response-handled', response);

    } catch (error) {
      console.error(`[SyncManager] Failed to handle sync response from ${response.peerId}:`, error);
      throw error;
    }
  }

  /**
   * Send sync request to peer (placeholder for actual P2P implementation)
   */
  private async sendSyncRequest(request: SyncRequest, changes: CRDTChange[]): Promise<void> {
    // This would be implemented with actual libp2p communication
    console.log(`[SyncManager] Would send sync request to ${request.peerId} with ${changes.length} changes`);
    
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * Get current sync status
   */
  getSyncStatus(): SyncStatus {
    return { ...this.syncStatus };
  }

  /**
   * Get sync history for all peers
   */
  getSyncHistory(): Map<string, number> {
    return new Map(this.syncHistory);
  }

  /**
   * Force sync with all connected peers
   */
  async forceSync(): Promise<void> {
    console.log('[SyncManager] Force syncing with all peers...');
    await this.performSync();
  }

  /**
   * Sync with a specific peer immediately
   */
  async syncWithPeerNow(peerId: string): Promise<void> {
    console.log(`[SyncManager] Force syncing with ${peerId}...`);
    await this.syncWithPeer(peerId);
  }

  /**
   * Get sync statistics
   */
  getSyncStats(): {
    totalPeers: number;
    syncedPeers: number;
    pendingRequests: number;
    changesExchanged: number;
    conflictsResolved: number;
    lastSync: number;
  } {
    const connectedPeers = this.peerManager.getAllPeers().filter(p => p.connectionStatus === 'connected');
    
    return {
      totalPeers: connectedPeers.length,
      syncedPeers: this.syncHistory.size,
      pendingRequests: this.pendingSyncRequests.size,
      changesExchanged: this.syncStatus.changesExchanged,
      conflictsResolved: this.syncStatus.conflictsResolved,
      lastSync: this.syncStatus.lastSync
    };
  }

  /**
   * Clear sync history
   */
  clearSyncHistory(): void {
    this.syncHistory.clear();
    this.pendingSyncRequests.clear();
    console.log('[SyncManager] Cleared sync history');
  }

  /**
   * Setup event listeners
   */
  private setupEventListeners(): void {
    // Listen for peer connection events
    this.peerManager.on('peer:connected', (peer) => {
      console.log(`[SyncManager] Peer connected: ${peer.peerId}, initiating sync`);
      this.syncWithPeer(peer.peerId);
    });

    this.peerManager.on('peer:disconnected', (peer) => {
      console.log(`[SyncManager] Peer disconnected: ${peer.peerId}, removing from sync history`);
      this.syncHistory.delete(peer.peerId);
    });

    // Listen for CRDT changes
    this.crdtManager.on('message:added', (message, change) => {
      console.log(`[SyncManager] New message added to CRDT: ${message.id}`);
      this.emit('sync:message-added', message, change);
    });

    this.crdtManager.on('changes:merged', (result) => {
      console.log(`[SyncManager] CRDT changes merged: ${result.changesApplied} applied, ${result.conflicts.length} conflicts`);
      this.emit('sync:changes-merged', result);
    });
  }

  /**
   * Handle offline peer synchronization
   */
  async syncOfflinePeer(peerId: string, offlineDuration: number): Promise<void> {
    console.log(`[SyncManager] Syncing offline peer ${peerId} (offline for ${offlineDuration}ms)`);

    // Get messages since the peer went offline
    const cutoffTime = Date.now() - offlineDuration;
    const messages = this.messageLog.getMessages().filter(msg => msg.timestamp > cutoffTime);

    if (messages.length > 0) {
      console.log(`[SyncManager] Found ${messages.length} messages to sync for offline peer ${peerId}`);
      
      // Add messages to CRDT
      for (const message of messages) {
        this.crdtManager.addMessage(message.message);
      }

      // Sync with the peer
      await this.syncWithPeer(peerId);
    }
  }
}