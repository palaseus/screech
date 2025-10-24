import { ChatMessage } from '@p2p-e2ee-chat/shared';
import { EventEmitter } from 'events';

export interface LogEntry {
  message: ChatMessage;
  vectorClock: Map<string, number>;
  prevHash: string | null;
  hash: string;
  timestamp: number;
}

export class MessageLog extends EventEmitter {
  private db: IDBDatabase | null = null;
  private log: LogEntry[] = [];
  private vectorClock: Map<string, number> = new Map();
  private dbName: string;
  private storeName: string = 'messages';

  constructor(peerId: string) {
    super();
    this.dbName = `chat-log-${peerId}`;
  }

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);

      request.onupgradeneeded = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        this.db.createObjectStore(this.storeName, { keyPath: 'message.id' });
      };

      request.onsuccess = async (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        console.log(`[MessageLog] IndexedDB '${this.dbName}' opened successfully.`);
        await this.loadLogFromDB();
        resolve();
      };

      request.onerror = (event) => {
        console.error('[MessageLog] IndexedDB error:', (event.target as IDBOpenDBRequest).error);
        reject((event.target as IDBOpenDBRequest).error);
      };
    });
  }

  private async loadLogFromDB(): Promise<void> {
    if (!this.db) return;
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(this.storeName, 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.getAll();

      request.onsuccess = () => {
        this.log = request.result.sort((a: LogEntry, b: LogEntry) => a.timestamp - b.timestamp);
        console.log(`[MessageLog] Loaded ${this.log.length} messages from IndexedDB.`);
        this.log.forEach(entry => {
          const senderCount = this.vectorClock.get(entry.message.senderId) || 0;
          this.vectorClock.set(entry.message.senderId, Math.max(senderCount, entry.vectorClock.get(entry.message.senderId) || 0));
        });
        resolve();
      };

      request.onerror = (event) => {
        console.error('[MessageLog] Error loading from IndexedDB:', (event.target as IDBRequest).error);
        reject((event.target as IDBRequest).error);
      };
    });
  }

  async addMessage(message: ChatMessage): Promise<LogEntry> {
    if (!this.db) {
      throw new Error('MessageLog not initialized. Call init() first.');
    }

    const senderId = message.senderId;
    const currentCount = this.vectorClock.get(senderId) || 0;
    this.vectorClock.set(senderId, currentCount + 1);

    const prevHash = this.log.length > 0 ? this.log[this.log.length - 1].hash : null;
    const newEntry: LogEntry = {
      message,
      vectorClock: new Map(this.vectorClock),
      prevHash,
      hash: this.calculateHash(message, prevHash, new Map(this.vectorClock)),
      timestamp: Date.now(),
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(this.storeName, 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.add(newEntry);

      request.onsuccess = () => {
        this.log.push(newEntry);
        this.emit('message:added', newEntry);
        console.log(`[MessageLog] Added message to log: ${message.id}`);
        resolve(newEntry);
      };

      request.onerror = (event) => {
        console.error('[MessageLog] Error adding message to IndexedDB:', (event.target as IDBRequest).error);
        reject((event.target as IDBRequest).error);
      };
    });
  }

  getMessages(): LogEntry[] {
    return [...this.log];
  }

  getLatestVectorClock(): Map<string, number> {
    return new Map(this.vectorClock);
  }

  private calculateHash(message: ChatMessage, prevHash: string | null, vc: Map<string, number>): string {
    const data = JSON.stringify({
      id: message.id,
      senderId: message.senderId,
      timestamp: message.timestamp,
      encryptedContent: Array.from(message.encryptedContent),
      prevHash,
      vectorClock: Array.from(vc.entries())
    });
    return btoa(unescape(encodeURIComponent(data)));
  }

  getMerkleRoot(): string {
    console.warn('[MessageLog] Merkle root calculation is a stub.');
    if (this.log.length === 0) return '';
    return this.log[this.log.length - 1].hash;
  }
}