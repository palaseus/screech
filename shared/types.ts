// Shared types for P2P E2EE chat application

export interface ChatMessage {
  id: string;
  senderId: string;
  recipientId?: string; // undefined for group messages
  timestamp: number;
  encryptedContent: Uint8Array;
  messageType: 'text' | 'file' | 'system';
  groupId?: string; // for future group chat expansion
}

export interface PeerInfo {
  peerId: string;
  multiaddrs: string[];
  identityKey: Uint8Array;
  signedPrekey: Uint8Array;
  signedPrekeySignature: Uint8Array;
  oneTimePrekeys: Uint8Array[];
  lastSeen: number;
  // Enhanced peer info for multi-peer support
  connectionStatus: 'connected' | 'connecting' | 'disconnected' | 'error';
  latency?: number; // in milliseconds
  connectionQuality: 'excellent' | 'good' | 'poor' | 'unknown';
  lastPing?: number;
  connectionCount: number;
  userAgent?: string;
  capabilities: string[]; // e.g., ['group-chat', 'file-sharing']
}

export interface PrekeyBundle {
  identityKey: Uint8Array;
  signedPrekey: Uint8Array;
  signedPrekeySignature: Uint8Array;
  oneTimePrekey?: Uint8Array;
}

export interface SignalSession {
  peerId: string;
  sessionId: string;
  createdAt: number;
  lastUsed: number;
  isActive: boolean;
}

export interface MessageLogEntry {
  messageId: string;
  timestamp: number;
  senderId: string;
  encryptedPayload: Uint8Array;
  messageHash: string; // for blockchain anchoring
}

// Protocol messages for peer communication
export interface ProtocolMessage {
  type: 'prekey_bundle_request' | 'prekey_bundle_response' | 'encrypted_message' | 'session_init';
  payload: any;
  timestamp: number;
  senderId: string;
}

// Group chat interfaces
export interface GroupChatInfo {
  groupId: string;
  name: string;
  members: string[];
  adminId: string;
  senderKeys: Map<string, Uint8Array>; // for Sender Keys protocol
  createdAt: number;
  lastActivity: number;
  description?: string;
  avatar?: string;
}

export interface GroupMember {
  peerId: string;
  role: 'admin' | 'member';
  joinedAt: number;
  lastSeen: number;
  senderKey?: Uint8Array;
}

export interface GroupMessage extends ChatMessage {
  groupId: string;
  senderKeyId: string;
  groupKeyRotation?: number;
}

export interface BlockchainAnchor {
  messageLogHash: string;
  merkleRoot: string;
  blockNumber?: number;
  transactionHash?: string;
  timestamp: number;
  network: 'ethereum' | 'polygon' | 'testnet';
  gasUsed?: number;
  confirmationCount?: number;
}

export interface AnchorStatus {
  transactionHash: string;
  blockNumber: number;
  confirmationCount: number;
  isConfirmed: boolean;
  gasUsed: number;
  network: string;
}

// Storage interfaces
export interface MessageLogEntry {
  messageId: string;
  timestamp: number;
  senderId: string;
  encryptedPayload: Uint8Array;
  messageHash: string;
  // Enhanced for persistent storage
  vectorClock: Map<string, number>;
  groupId?: string;
  messageType: 'text' | 'file' | 'system' | 'group';
  deliveryStatus: 'sent' | 'delivered' | 'read' | 'failed';
}

// Debug and logging interfaces
export interface LogEntry {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  timestamp: number;
  component: string;
  peerId?: string;
  metadata?: Record<string, any>;
}

export interface NetworkStats {
  totalPeers: number;
  connectedPeers: number;
  averageLatency: number;
  messagesPerSecond: number;
  uptime: number;
  bandwidthUsage: {
    incoming: number;
    outgoing: number;
  };
}

// Configuration interfaces
export interface AppConfig {
  features: {
    blockchain: boolean;
    groupChat: boolean;
    fileSharing: boolean;
    debugMode: boolean;
  };
  blockchain: {
    enabled: boolean;
    network: 'ethereum' | 'polygon' | 'testnet';
    contractAddress?: string;
    anchorInterval: number; // seconds
  };
  storage: {
    provider: 'orbitdb' | 'indexeddb' | 'memory';
    syncInterval: number; // seconds
    maxOfflineMessages: number;
  };
  ui: {
    colorScheme: 'auto' | 'light' | 'dark';
    showDebugPanel: boolean;
    logLevel: 'debug' | 'info' | 'warn' | 'error';
  };
}
