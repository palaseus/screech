# screech

A research implementation of decentralized, end-to-end encrypted peer-to-peer communication using modern web technologies and cryptographic protocols.

## Overview

screech explores the intersection of distributed systems, cryptography, and web technologies to create a resilient communication platform that operates without central authoritative entities. Built as an educational project, it demonstrates practical applications of peer-to-peer networking, end-to-end encryption, and decentralized message synchronization.

## Core Concepts

### Decentralized Communication
- **Peer Discovery**: Automatic peer discovery through DHT and bootstrap mechanisms
- **Mesh Networking**: Self-organizing network topology with multi-hop message routing
- **Fault Tolerance**: Graceful handling of peer disconnections and network partitions

### Cryptographic Security
- **Signal Protocol**: X3DH key agreement and Double Ratchet for forward secrecy
- **Group Messaging**: Sender keys for encrypted group communication
- **Message Integrity**: Cryptographic verification of message authenticity

### Synchronization & Consistency
- **Conflict Resolution**: CRDT-based message synchronization across peers
- **Offline Support**: Message queuing and synchronization when peers reconnect
- **Append-Only Logs**: Immutable message history with vector clocks

## Unique Applications

### Inter-System Communication
Connect disparate systems through a unified communication layer:
- **Microservices Coordination**: Enable secure communication between distributed services
- **IoT Device Networks**: Create resilient communication channels for IoT ecosystems
- **Cross-Platform Integration**: Bridge different platforms and protocols through a common P2P layer

### Research & Education
- **Distributed Systems Study**: Explore consensus algorithms, network topologies, and failure modes
- **Cryptography Research**: Implement and test various encryption schemes and key management strategies
- **Network Protocol Analysis**: Study peer discovery, routing, and message propagation patterns

### Decentralized Collaboration
- **Distributed Teams**: Enable secure communication for geographically distributed teams
- **Academic Research**: Facilitate collaboration between research institutions
- **Open Source Projects**: Create communication channels for decentralized development

## Technical Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    screech Network                          │
├─────────────────────────────────────────────────────────────┤
│  Browser Layer                                              │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐            │
│  │   Peer A    │ │   Peer B    │ │   Peer C    │            │
│  │             │ │             │ │             │            │
│  │ ┌─────────┐ │ │ ┌─────────┐ │ │ ┌─────────┐ │            │
│  │ │  React  │ │ │ │  React  │ │ │ │  React  │ │            │
│  │ │   UI    │ │ │ │   UI    │ │ │ │   UI    │ │            │
│  │ └─────────┘ │ │ └─────────┘ │ │ └─────────┘ │            │
│  │ ┌─────────┐ │ │ ┌─────────┐ │ │ ┌─────────┐ │            │
│  │ │ libp2p  │ │ │ │ libp2p  │ │ │ │ libp2p  │ │            │
│  │ │  P2P    │ │ │ │  P2P    │ │ │ │  P2P    │ │            │
│  │ └─────────┘ │ │ └─────────┘ │ │ └─────────┘ │            │
│  └─────────────┘ └─────────────┘ └─────────────┘            │
│                                                             │
│  Network Layer (WebRTC, DHT, GossipSub)                     │
│  ┌─────────────────────────────────────────────────────────┐│
│  │              Decentralized Message Routing              ││
│  └─────────────────────────────────────────────────────────┘│
│                                                             │
│  Cryptographic Layer                                        │
│  ┌─────────────────────────────────────────────────────────┐│
│  │        Signal Protocol + CRDT Synchronization           ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

## Quick Start

### Prerequisites
- Node.js 18+ 
- Modern web browser with WebRTC support

### Installation
```bash
git clone https://github.com/palaseus/screech.git
cd screech
npm install
```

### Local Development
```bash
# Start the application
npm start

# Open browser to http://localhost:5173
# Open multiple browser windows to test peer-to-peer communication
```

### Internet Communication
```bash
# Deploy backend to internet
npm run deploy:internet

# Configure frontend for remote backend
export VITE_BACKEND_URL=https://your-backend-url.com
cd frontend && npm run dev
```

## Documentation

- **[Architecture Guide](docs/architecture.md)** - Detailed system design and component interactions
- **[Cryptographic Implementation](docs/cryptography.md)** - Signal protocol and encryption details
- **[Network Protocols](docs/networking.md)** - P2P networking and message routing
- **[Synchronization](docs/synchronization.md)** - CRDT implementation and conflict resolution
- **[Research Applications](docs/research.md)** - Educational use cases and research directions
- **[API Reference](docs/api.md)** - Complete API documentation

## Research Areas

### Distributed Systems
- Peer discovery algorithms and network topology optimization
- Message routing strategies and fault tolerance mechanisms
- Consensus protocols and Byzantine fault tolerance

### Cryptography
- Key management and rotation strategies
- Group messaging encryption schemes
- Privacy-preserving communication protocols

### Network Science
- Graph theory applications in P2P networks
- Information propagation and epidemic algorithms
- Network resilience and attack resistance

## Contributing

This project welcomes contributions in the following areas:
- Cryptographic protocol implementations
- Network optimization algorithms
- User interface improvements
- Documentation and educational materials
- Research applications and use cases

## License

MIT License - See [LICENSE](LICENSE) for details.

## Acknowledgments

- [libp2p](https://libp2p.io/) for P2P networking primitives
- [Signal Protocol](https://signal.org/docs/) for end-to-end encryption
- [Automerge](https://automerge.org/) for CRDT synchronization
- The broader open source community for foundational technologies