# Architecture Guide

## System Overview

screech implements a decentralized communication system using a layered architecture that separates concerns between user interface, networking, and cryptographic operations.

## Component Architecture

### Frontend Layer
- **React Application**: User interface and state management
- **libp2p Integration**: P2P networking and peer discovery
- **Signal Protocol**: End-to-end encryption implementation
- **CRDT Synchronization**: Message conflict resolution

### Backend Layer
- **Bootstrap Server**: Initial peer discovery and message relay
- **Message Store**: Temporary message storage and distribution
- **Peer Registry**: Active peer tracking and session management

### Network Layer
- **WebRTC**: Browser-to-browser communication
- **DHT**: Distributed hash table for peer discovery
- **GossipSub**: Pub/sub messaging for message propagation
- **Circuit Relay**: NAT traversal and connectivity

## Data Flow

### Message Sending
1. User types message in React UI
2. Message encrypted using Signal protocol
3. Message sent to backend via HTTP
4. Backend distributes to all connected peers
5. Peers receive and decrypt message
6. UI updates with new message

### Peer Discovery
1. Frontend connects to bootstrap server
2. Registers as active peer
3. Receives list of other active peers
4. Establishes direct P2P connections via WebRTC
5. Maintains connection health monitoring

### Synchronization
1. Messages stored in append-only log
2. Vector clocks track message ordering
3. CRDT algorithms resolve conflicts
4. Offline peers sync on reconnection

## Security Model

### Encryption
- **X3DH Key Agreement**: Initial key exchange
- **Double Ratchet**: Forward secrecy and key rotation
- **Sender Keys**: Group messaging encryption
- **Perfect Forward Secrecy**: Past messages remain secure

### Authentication
- **Peer Identity**: Unique peer identifiers
- **Message Signing**: Cryptographic message authenticity
- **Session Management**: Secure session establishment

### Privacy
- **Metadata Minimization**: Reduced information leakage
- **Traffic Analysis Resistance**: Timing obfuscation
- **Anonymous Communication**: No central user registry

## Scalability Considerations

### Peer Management
- **Connection Limits**: Configurable peer count limits
- **Session Tracking**: Unique session identification
- **Cleanup Mechanisms**: Automatic peer removal

### Message Handling
- **Queue Management**: Message queuing and delivery
- **Deduplication**: Prevent duplicate message processing
- **Rate Limiting**: Prevent message flooding

### Network Optimization
- **Routing Algorithms**: Efficient message routing
- **Connection Pooling**: Reuse of network connections
- **Load Balancing**: Distribute network load

## Failure Modes

### Network Partitions
- **Split-Brain Prevention**: Detect and handle network splits
- **Reconnection Logic**: Automatic reconnection attempts
- **Message Recovery**: Replay missed messages

### Peer Failures
- **Health Monitoring**: Detect peer disconnections
- **Graceful Degradation**: Continue operation with fewer peers
- **State Recovery**: Restore state on reconnection

### Cryptographic Failures
- **Key Rotation**: Automatic key updates
- **Compromise Detection**: Detect key compromises
- **Recovery Procedures**: Re-establish secure channels
