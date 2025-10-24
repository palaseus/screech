# API Reference

## Backend API

### Health Check
```http
GET /health
```
Returns server health status and basic information.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": 1761341234872,
  "peerCount": 0,
  "message": "P2P E2EE Chat Bootstrap Server"
}
```

### Peer Management

#### Register Peer
```http
POST /register-peer
```
Register a new peer with the bootstrap server.

**Request Body:**
```json
{
  "peerId": "peer-session-1234567890-abc123-1234567890",
  "multiaddrs": ["/ip4/127.0.0.1/tcp/0/webrtc"],
  "identityKey": [1, 2, 3, ...],
  "signedPrekey": [4, 5, 6, ...],
  "signedPrekeySignature": [7, 8, 9, ...],
  "oneTimePrekeys": [[10, 11, 12, ...]],
  "lastSeen": 1761341234872,
  "connectionStatus": "connected",
  "connectionQuality": "unknown",
  "connectionCount": 1,
  "capabilities": ["basic-chat"]
}
```

**Response:**
```json
{
  "success": true,
  "peerCount": 1,
  "message": "Peer registered"
}
```

#### Get Bootstrap Peers
```http
GET /bootstrap-peers
```
Retrieve list of all registered peers.

**Response:**
```json
{
  "peers": [
    {
      "peerId": "peer-session-1234567890-abc123-1234567890",
      "multiaddrs": ["/ip4/127.0.0.1/tcp/0/webrtc"],
      "lastSeen": 1761341234872,
      "connectionStatus": "connected"
    }
  ],
  "bootstrapNode": {
    "peerId": "bootstrap-server",
    "multiaddrs": ["/ip4/127.0.0.1/tcp/3001/http"]
  }
}
```

### Message Management

#### Send Chat Room Message
```http
POST /chatroom-message
```
Send a message to the shared chat room.

**Request Body:**
```json
{
  "message": {
    "id": "msg-1761341234872",
    "senderId": "peer-session-1234567890-abc123-1234567890",
    "recipientId": "chatroom",
    "encryptedContent": [72, 101, 108, 108, 111],
    "timestamp": 1761341234872,
    "messageType": "text"
  },
  "senderId": "peer-session-1234567890-abc123-1234567890"
}
```

**Response:**
```json
{
  "success": true,
  "messageId": "msg-1761341234872",
  "totalMessages": 1
}
```

#### Get Chat Room Messages
```http
GET /chatroom-messages
```
Retrieve all messages from the shared chat room.

**Response:**
```json
{
  "messages": [
    {
      "id": "msg-1761341234872",
      "senderId": "peer-session-1234567890-abc123-1234567890",
      "recipientId": "chatroom",
      "encryptedContent": [72, 101, 108, 108, 111],
      "timestamp": 1761341234872,
      "messageType": "text"
    }
  ],
  "totalCount": 1
}
```

#### Clear Chat Logs
```http
DELETE /clear-chat-logs
```
Clear all messages from the chat room.

**Response:**
```json
{
  "success": true,
  "clearedCount": 5,
  "message": "Chat logs cleared successfully"
}
```

### Peer-Specific Operations

#### Get Peer Messages
```http
GET /peer/:peerId/messages
```
Retrieve messages for a specific peer.

**Response:**
```json
{
  "messages": [
    {
      "id": "msg-1761341234872",
      "senderId": "peer-session-1234567890-abc123-1234567890",
      "recipientId": "peer-session-0987654321-xyz789-0987654321",
      "encryptedContent": [72, 101, 108, 108, 111],
      "timestamp": 1761341234872,
      "messageType": "text"
    }
  ]
}
```

#### Clear Peer Messages
```http
DELETE /peer/:peerId/messages
```
Clear messages for a specific peer.

**Response:**
```json
{
  "success": true
}
```

#### Get Peer Prekey Bundle
```http
GET /peer/:peerId/prekey-bundle
```
Retrieve cryptographic keys for a peer.

**Response:**
```json
{
  "identityKey": [1, 2, 3, ...],
  "signedPrekey": [4, 5, 6, ...],
  "signedPrekeySignature": [7, 8, 9, ...],
  "oneTimePrekeys": [[10, 11, 12, ...]]
}
```

### Administrative Operations

#### Clear All Peers
```http
DELETE /clear-all-peers
```
Clear all registered peers and messages (for testing).

**Response:**
```json
{
  "success": true,
  "clearedCount": 3
}
```

## Frontend API

### Environment Variables

#### Backend URL Configuration
```bash
export VITE_BACKEND_URL=https://your-backend-url.com
```

### React Components

#### App Component
Main application component that manages state and coordinates between other components.

**Props:** None

**State:**
- `messages`: Array of chat messages
- `peers`: Array of connected peers
- `isConnected`: Connection status
- `peerId`: Current peer identifier

#### ChatWindow Component
Displays chat messages and handles message input.

**Props:**
- `messages`: Array of chat messages
- `onSendMessage`: Function to send messages
- `isConnected`: Connection status

#### PeerList Component
Displays list of connected peers.

**Props:**
- `peers`: Array of peer information
- `onPeerSelect`: Function to handle peer selection

### Utility Functions

#### Message Sending
```typescript
const sendMessage = async (messageText: string) => {
  // Sends message to chat room via backend
}
```

#### Peer Discovery
```typescript
const discoverRealPeers = async () => {
  // Discovers peers from backend
}
```

#### Chat Clearing
```typescript
const clearChatLogs = async () => {
  // Clears chat logs via backend
}
```

## Data Types

### ChatMessage
```typescript
interface ChatMessage {
  id: string;
  senderId: string;
  recipientId: string;
  encryptedContent: Uint8Array;
  timestamp: number;
  messageType: 'text' | 'image' | 'file';
}
```

### PeerInfo
```typescript
interface PeerInfo {
  peerId: string;
  multiaddrs: string[];
  identityKey: Uint8Array;
  signedPrekey: Uint8Array;
  signedPrekeySignature: Uint8Array;
  oneTimePrekeys: Uint8Array[];
  lastSeen: number;
  connectionStatus: 'connected' | 'disconnected' | 'connecting';
  connectionQuality: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown';
  connectionCount: number;
  capabilities: string[];
}
```

### VectorClock
```typescript
interface VectorClock {
  [peerId: string]: number;
}
```

## Error Handling

### HTTP Status Codes
- `200`: Success
- `400`: Bad Request
- `404`: Not Found
- `409`: Conflict (peer already exists)
- `429`: Too Many Requests (peer limit exceeded)
- `500`: Internal Server Error

### Error Response Format
```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "timestamp": 1761341234872
}
```

## Rate Limiting

### Peer Registration
- Maximum 2 peers per session (configurable)
- One peer per browser session
- Automatic cleanup of inactive peers

### Message Sending
- No rate limiting currently implemented
- Messages queued during offline periods
- Automatic retry on failure

## Security Considerations

### CORS Configuration
- Allows all origins for internet access
- Credentials enabled for authentication
- Configurable for specific domains

### Input Validation
- Message content validation
- Peer ID format validation
- Timestamp validation
- Type checking for all inputs

### Error Information
- Limited error details in responses
- No sensitive information in error messages
- Proper error logging on server side
