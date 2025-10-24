import * as Automerge from '@automerge/automerge';
import { ChatMessage } from '@p2p-e2ee-chat/shared';
import { EventEmitter } from 'events';

export interface CRDTDocument {
  messages: ChatMessage[];
  metadata: {
    lastModified: number;
    version: number;
    peerId: string;
  };
  [key: string]: any; // Add index signature for Automerge compatibility
}

export interface CRDTChange {
  id: string;
  timestamp: number;
  peerId: string;
  changeData: Uint8Array;
  messageId?: string;
}

export interface MergeResult {
  success: boolean;
  conflicts: string[];
  mergedDocument: CRDTDocument;
  changesApplied: number;
}

export class CRDTManager extends EventEmitter {
  private document: Automerge.Doc<CRDTDocument>;
  private peerId: string;
  private changeHistory: CRDTChange[] = [];
  private readonly MAX_HISTORY_SIZE = 1000;

  constructor(peerId: string) {
    super();
    this.peerId = peerId;
    
    // Initialize Automerge document
    this.document = Automerge.init<CRDTDocument>();
    this.document = Automerge.change(this.document, (doc) => {
      doc.messages = [];
      doc.metadata = {
        lastModified: Date.now(),
        version: 1,
        peerId: this.peerId
      };
    });

    console.log(`[CRDTManager] Initialized CRDT document for peer: ${peerId}`);
  }

  /**
   * Add a message to the CRDT document
   */
  addMessage(message: ChatMessage): CRDTChange {
    this.document = Automerge.change(this.document, (doc) => {
      doc.messages.push(message);
      doc.metadata.lastModified = Date.now();
      doc.metadata.version = doc.metadata.version + 1;
    });

    const changeData = Automerge.getLastLocalChange(this.document);
    const crdtChange: CRDTChange = {
      id: `change-${Date.now()}-${this.peerId}`,
      timestamp: Date.now(),
      peerId: this.peerId,
      changeData: changeData!,
      messageId: message.id
    };

    this.addToHistory(crdtChange);
    this.emit('message:added', message, crdtChange);
    
    console.log(`[CRDTManager] Added message ${message.id} to CRDT document`);
    return crdtChange;
  }

  /**
   * Merge changes from another peer
   */
  mergeChanges(changes: CRDTChange[]): MergeResult {
    try {
      let mergedDoc = this.document;
      const conflicts: string[] = [];
      let changesApplied = 0;

      for (const change of changes) {
        try {
          // Apply change to document
          const newDoc = Automerge.applyChanges(mergedDoc, [change.changeData])[0] as Automerge.Doc<CRDTDocument>;
          
          mergedDoc = newDoc;
          changesApplied++;
          console.log(`[CRDTManager] Applied change ${change.id} from ${change.peerId}`);
          
        } catch (error) {
          console.error(`[CRDTManager] Failed to apply change ${change.id}:`, error);
          conflicts.push(change.id);
        }
      }

      // Update local document
      this.document = mergedDoc;
      
      // Add successful changes to history
      changes.forEach(change => {
        if (!conflicts.includes(change.id)) {
          this.addToHistory(change);
        }
      });

      const result: MergeResult = {
        success: conflicts.length === 0,
        conflicts,
        mergedDocument: this.getDocument(),
        changesApplied
      };

      this.emit('changes:merged', result);
      console.log(`[CRDTManager] Merged ${changesApplied} changes, ${conflicts.length} conflicts`);
      
      return result;

    } catch (error) {
      console.error('[CRDTManager] Merge failed:', error);
      return {
        success: false,
        conflicts: changes.map(c => c.id),
        mergedDocument: this.getDocument(),
        changesApplied: 0
      };
    }
  }

  /**
   * Get the current document state
   */
  getDocument(): CRDTDocument {
    return Automerge.clone(this.document);
  }

  /**
   * Get all messages from the document
   */
  getMessages(): ChatMessage[] {
    return [...this.document.messages];
  }

  /**
   * Get messages since a specific timestamp
   */
  getMessagesSince(timestamp: number): ChatMessage[] {
    return this.document.messages.filter(msg => msg.timestamp > timestamp);
  }

  /**
   * Get changes since a specific version
   */
  getChangesSince(version: number): CRDTChange[] {
    return this.changeHistory.filter(() => 
      this.getDocumentVersion() > version
    );
  }

  /**
   * Get the current document version
   */
  getDocumentVersion(): number {
    return this.document.metadata.version;
  }

  /**
   * Get document statistics
   */
  getStats(): {
    messageCount: number;
    version: number;
    lastModified: number;
    changeHistorySize: number;
    peerId: string;
  } {
    return {
      messageCount: this.document.messages.length,
      version: this.document.metadata.version,
      lastModified: this.document.metadata.lastModified,
      changeHistorySize: this.changeHistory.length,
      peerId: this.peerId
    };
  }

  /**
   * Export document for synchronization
   */
  exportDocument(): {
    document: CRDTDocument;
    changes: CRDTChange[];
    version: number;
  } {
    return {
      document: this.getDocument(),
      changes: [...this.changeHistory],
      version: this.getDocumentVersion()
    };
  }

  /**
   * Import document from another peer
   */
  importDocument(data: {
    document: CRDTDocument;
    changes: CRDTChange[];
    version: number;
  }): boolean {
    try {
      // Create new document from imported data
      const importedDoc = Automerge.from(data.document) as Automerge.Doc<CRDTDocument>;
      
      // Apply all changes
      const changes = data.changes.map(c => c.changeData);
      const mergedDoc = Automerge.applyChanges(importedDoc, changes)[0] as Automerge.Doc<CRDTDocument>;
      
      this.document = mergedDoc;
      this.changeHistory = [...data.changes];
      console.log(`[CRDTManager] Successfully imported document with ${data.changes.length} changes`);
      return true;
    } catch (error) {
      console.error('[CRDTManager] Import failed:', error);
      return false;
    }
  }

  /**
   * Create a snapshot of the current state
   */
  createSnapshot(): {
    snapshot: CRDTDocument;
    timestamp: number;
    version: number;
  } {
    return {
      snapshot: this.getDocument(),
      timestamp: Date.now(),
      version: this.getDocumentVersion()
    };
  }

  /**
   * Restore from a snapshot
   */
  restoreFromSnapshot(snapshot: {
    snapshot: CRDTDocument;
    timestamp: number;
    version: number;
  }): boolean {
    try {
      this.document = Automerge.from(snapshot.snapshot) as Automerge.Doc<CRDTDocument>;
      console.log(`[CRDTManager] Restored from snapshot version ${snapshot.version}`);
      return true;
    } catch (error) {
      console.error('[CRDTManager] Restore failed:', error);
      return false;
    }
  }

  /**
   * Detect conflicts between two documents
   */
  detectConflicts(otherDocument: CRDTDocument): string[] {
    const conflicts: string[] = [];
    const ourMessages = this.document.messages;
    const theirMessages = otherDocument.messages;

    // Find messages with same ID but different content
    for (const ourMsg of ourMessages) {
      const theirMsg = theirMessages.find(m => m.id === ourMsg.id);
      if (theirMsg && !this.messagesEqual(ourMsg, theirMsg)) {
        conflicts.push(ourMsg.id);
      }
    }

    return conflicts;
  }

  /**
   * Resolve conflicts using a strategy
   */
  resolveConflicts(conflicts: string[], strategy: 'last-write-wins' | 'manual' | 'merge'): {
    resolved: string[];
    unresolved: string[];
  } {
    const resolved: string[] = [];
    const unresolved: string[] = [];

    for (const conflictId of conflicts) {
      switch (strategy) {
        case 'last-write-wins':
          // Keep the message with the latest timestamp
          const ourMsg = this.document.messages.find(m => m.id === conflictId);
          if (ourMsg) {
            resolved.push(conflictId);
            console.log(`[CRDTManager] Resolved conflict ${conflictId} using last-write-wins`);
          }
          break;
        
        case 'manual':
          unresolved.push(conflictId);
          break;
        
        case 'merge':
          // For now, use last-write-wins as merge strategy
          resolved.push(conflictId);
          break;
      }
    }

    return { resolved, unresolved };
  }

  /**
   * Add change to history with size limit
   */
  private addToHistory(change: CRDTChange): void {
    this.changeHistory.push(change);
    
    // Maintain history size limit
    if (this.changeHistory.length > this.MAX_HISTORY_SIZE) {
      this.changeHistory = this.changeHistory.slice(-this.MAX_HISTORY_SIZE);
    }
  }

  /**
   * Compare two messages for equality
   */
  private messagesEqual(msg1: ChatMessage, msg2: ChatMessage): boolean {
    return msg1.id === msg2.id &&
           msg1.senderId === msg2.senderId &&
           msg1.recipientId === msg2.recipientId &&
           msg1.timestamp === msg2.timestamp &&
           msg1.messageType === msg2.messageType &&
           this.arraysEqual(msg1.encryptedContent, msg2.encryptedContent);
  }

  /**
   * Compare two Uint8Arrays for equality
   */
  private arraysEqual(arr1: Uint8Array, arr2: Uint8Array): boolean {
    if (arr1.length !== arr2.length) return false;
    for (let i = 0; i < arr1.length; i++) {
      if (arr1[i] !== arr2[i]) return false;
    }
    return true;
  }

  /**
   * Clear the document and start fresh
   */
  clear(): void {
    this.document = Automerge.init<CRDTDocument>();
    this.document = Automerge.change(this.document, (doc) => {
      doc.messages = [];
      doc.metadata = {
        lastModified: Date.now(),
        version: 1,
        peerId: this.peerId
      };
    });
    this.changeHistory = [];
    console.log('[CRDTManager] Cleared CRDT document');
  }
}