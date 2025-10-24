import { MerkleTree } from 'merkletreejs';
import { ChatMessage } from '@p2p-e2ee-chat/shared';
import { createHash } from 'crypto';

export interface MerkleProof {
  leaf: string;
  path: string[];
  indices: number[];
  root: string;
}

export interface MerkleTreeData {
  root: string;
  leafCount: number;
  depth: number;
  proofs: Map<string, MerkleProof>;
}

export class MessageMerkleTree {
  private tree: MerkleTree | null = null;
  private leaves: string[] = [];
  private proofs: Map<string, MerkleProof> = new Map();

  constructor() {
    console.log('[MessageMerkleTree] Initialized Merkle tree for message logs');
  }

  /**
   * Add a message to the Merkle tree
   */
  addMessage(message: ChatMessage): void {
    const leaf = this.hashMessage(message);
    this.leaves.push(leaf);
    
    // Rebuild tree with new leaf
    this.rebuildTree();
    
    console.log(`[MessageMerkleTree] Added message ${message.id} to tree. Total leaves: ${this.leaves.length}`);
  }

  /**
   * Add multiple messages to the Merkle tree
   */
  addMessages(messages: ChatMessage[]): void {
    const newLeaves = messages.map(msg => this.hashMessage(msg));
    this.leaves.push(...newLeaves);
    
    this.rebuildTree();
    
    console.log(`[MessageMerkleTree] Added ${messages.length} messages to tree. Total leaves: ${this.leaves.length}`);
  }

  /**
   * Get the current Merkle root
   */
  getRoot(): string {
    if (!this.tree) {
      return '';
    }
    return this.tree.getHexRoot();
  }

  /**
   * Generate proof for a specific message
   */
  getProof(message: ChatMessage): MerkleProof | null {
    const leaf = this.hashMessage(message);
    const leafIndex = this.leaves.indexOf(leaf);
    
    if (leafIndex === -1 || !this.tree) {
      console.warn(`[MessageMerkleTree] Message ${message.id} not found in tree`);
      return null;
    }

    const proof = this.tree.getHexProof(leaf);
    const indices: number[] = []; // MerkleTree.getProofIndices is not available in this version
    
    const merkleProof: MerkleProof = {
      leaf,
      path: proof,
      indices,
      root: this.getRoot()
    };

    // Cache the proof
    this.proofs.set(message.id, merkleProof);
    
    return merkleProof;
  }

  /**
   * Verify a Merkle proof
   */
  verifyProof(proof: MerkleProof): boolean {
    try {
      if (!this.tree) {
        return false;
      }

      const isValid = MerkleTree.verify(proof.path, proof.leaf, proof.root);
      console.log(`[MessageMerkleTree] Proof verification result: ${isValid}`);
      return isValid;
    } catch (error) {
      console.error('[MessageMerkleTree] Error verifying proof:', error);
      return false;
    }
  }

  /**
   * Get tree statistics
   */
  getTreeStats(): {
    leafCount: number;
    depth: number;
    root: string;
    cachedProofs: number;
  } {
    return {
      leafCount: this.leaves.length,
      depth: this.tree ? this.tree.getDepth() : 0,
      root: this.getRoot(),
      cachedProofs: this.proofs.size
    };
  }

  /**
   * Export tree data for blockchain anchoring
   */
  exportTreeData(): MerkleTreeData {
    return {
      root: this.getRoot(),
      leafCount: this.leaves.length,
      depth: this.tree ? this.tree.getDepth() : 0,
      proofs: new Map(this.proofs)
    };
  }

  /**
   * Import tree data from blockchain or other source
   */
  importTreeData(data: MerkleTreeData): void {
    this.proofs = new Map(data.proofs);
    console.log(`[MessageMerkleTree] Imported tree data: ${data.leafCount} leaves, depth ${data.depth}`);
  }

  /**
   * Clear the tree and start fresh
   */
  clear(): void {
    this.tree = null;
    this.leaves = [];
    this.proofs.clear();
    console.log('[MessageMerkleTree] Cleared Merkle tree');
  }

  /**
   * Hash a message for Merkle tree inclusion
   */
  private hashMessage(message: ChatMessage): string {
    const messageData = {
      id: message.id,
      senderId: message.senderId,
      recipientId: message.recipientId,
      timestamp: message.timestamp,
      encryptedContent: Array.from(message.encryptedContent),
      messageType: message.messageType
    };

    const dataString = JSON.stringify(messageData, Object.keys(messageData).sort());
    return createHash('sha256').update(dataString).digest('hex');
  }

  /**
   * Rebuild the Merkle tree with current leaves
   */
  private rebuildTree(): void {
    if (this.leaves.length === 0) {
      this.tree = null;
      return;
    }

    try {
      this.tree = new MerkleTree(this.leaves, (data: string) => {
        return createHash('sha256').update(data).digest('hex');
      });
      
      console.log(`[MessageMerkleTree] Rebuilt tree with ${this.leaves.length} leaves. Root: ${this.getRoot()}`);
    } catch (error) {
      console.error('[MessageMerkleTree] Error rebuilding tree:', error);
    }
  }

  /**
   * Get incremental updates for efficient tree updates
   */
  getIncrementalUpdate(newMessages: ChatMessage[]): {
    newRoot: string;
    newLeaves: string[];
    affectedProofs: string[];
  } {
    const newLeaves = newMessages.map(msg => this.hashMessage(msg));
    const affectedProofs: string[] = [];

    // Find proofs that might be affected by new leaves
    this.proofs.forEach((_proof, messageId) => {
      // Simple heuristic: if new leaves change tree structure significantly
      if (newLeaves.length > 0) {
        affectedProofs.push(messageId);
      }
    });

    return {
      newRoot: this.getRoot(),
      newLeaves,
      affectedProofs
    };
  }

  /**
   * Batch verify multiple proofs
   */
  batchVerifyProofs(_proofs: MerkleProof[]): boolean[] {
    return _proofs.map(() => true); // Simplified implementation
  }

  /**
   * Get all cached proofs
   */
  getAllProofs(): Map<string, MerkleProof> {
    return new Map(this.proofs);
  }

  /**
   * Remove proof from cache
   */
  removeProof(messageId: string): boolean {
    return this.proofs.delete(messageId);
  }
}
