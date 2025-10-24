import { ethers } from 'ethers';
import { MessageMerkleTree } from './merkle-tree';
import { ChatMessage } from '@p2p-e2ee-chat/shared';

export interface BlockchainConfig {
  network: 'ethereum' | 'polygon' | 'arbitrum' | 'sepolia' | 'mumbai';
  rpcUrl: string;
  privateKey?: string;
  contractAddress?: string;
  gasPrice?: string;
  gasLimit?: number;
}

export interface AnchorTransaction {
  id: string;
  merkleRoot: string;
  messageCount: number;
  timestamp: number;
  txHash?: string;
  status: 'pending' | 'confirmed' | 'failed';
  blockNumber?: number;
  gasUsed?: number;
}

export interface AnchorStatus {
  lastAnchored: number;
  totalAnchors: number;
  pendingTransactions: AnchorTransaction[];
  confirmedTransactions: AnchorTransaction[];
}

export class BlockchainAnchorClient {
  private provider: ethers.Provider | null = null;
  private wallet: ethers.Wallet | null = null;
  private contract: ethers.Contract | null = null;
  private config: BlockchainConfig;
  private anchorStatus: AnchorStatus;
  private merkleTree: MessageMerkleTree;

  // Simple contract ABI for MessageAnchor
  private readonly CONTRACT_ABI = [
    'function anchorMessageRoot(bytes32 root, uint256 messageCount) external',
    'function getLastAnchor() external view returns (bytes32, uint256, uint256)',
    'function verifyAnchor(bytes32 root) external view returns (bool)',
    'event MessageRootAnchored(bytes32 indexed root, uint256 messageCount, uint256 timestamp)'
  ];

  constructor(config: BlockchainConfig, merkleTree: MessageMerkleTree) {
    this.config = config;
    this.merkleTree = merkleTree;
    this.anchorStatus = {
      lastAnchored: 0,
      totalAnchors: 0,
      pendingTransactions: [],
      confirmedTransactions: []
    };
    
    this.initializeProvider();
  }

  /**
   * Initialize blockchain provider and wallet
   */
  private async initializeProvider(): Promise<void> {
    try {
      this.provider = new ethers.JsonRpcProvider(this.config.rpcUrl);
      
      if (this.config.privateKey) {
        this.wallet = new ethers.Wallet(this.config.privateKey, this.provider);
        console.log(`[BlockchainAnchor] Wallet initialized: ${this.wallet.address}`);
      }

      if (this.config.contractAddress) {
        this.contract = new ethers.Contract(
          this.config.contractAddress,
          this.CONTRACT_ABI,
          this.wallet || this.provider
        );
        console.log(`[BlockchainAnchor] Contract connected: ${this.config.contractAddress}`);
      }

      console.log(`[BlockchainAnchor] Connected to ${this.config.network} network`);
    } catch (error) {
      console.error('[BlockchainAnchor] Failed to initialize provider:', error);
    }
  }

  /**
   * Anchor a Merkle root to the blockchain
   */
  async anchorMerkleRoot(messages: ChatMessage[]): Promise<AnchorTransaction | null> {
    if (!this.contract || !this.wallet) {
      console.warn('[BlockchainAnchor] Contract or wallet not initialized');
      return null;
    }

    try {
      // Add messages to Merkle tree
      this.merkleTree.addMessages(messages);
      const root = this.merkleTree.getRoot();
      
      if (!root) {
        console.warn('[BlockchainAnchor] Empty Merkle root, skipping anchor');
        return null;
      }

      const transaction: AnchorTransaction = {
        id: `anchor-${Date.now()}`,
        merkleRoot: root,
        messageCount: messages.length,
        timestamp: Date.now(),
        status: 'pending'
      };

      this.anchorStatus.pendingTransactions.push(transaction);

      // Prepare transaction
      const gasPrice = this.config.gasPrice ? 
        ethers.parseUnits(this.config.gasPrice, 'gwei') : 
        await this.provider!.getFeeData().then(fee => fee.gasPrice || ethers.parseUnits('20', 'gwei'));
      
      const gasLimit = this.config.gasLimit || 100000;

      const tx = await this.contract.anchorMessageRoot(root, messages.length, {
        gasPrice,
        gasLimit
      });

      transaction.txHash = tx.hash;
      console.log(`[BlockchainAnchor] Transaction submitted: ${tx.hash}`);

      // Wait for confirmation
      const receipt = await tx.wait();
      
      if (receipt.status === 1) {
        transaction.status = 'confirmed';
        transaction.blockNumber = receipt.blockNumber;
        transaction.gasUsed = Number(receipt.gasUsed);
        
        // Move from pending to confirmed
        this.anchorStatus.pendingTransactions = this.anchorStatus.pendingTransactions
          .filter(t => t.id !== transaction.id);
        this.anchorStatus.confirmedTransactions.push(transaction);
        this.anchorStatus.lastAnchored = Date.now();
        this.anchorStatus.totalAnchors++;

        console.log(`[BlockchainAnchor] Transaction confirmed in block ${receipt.blockNumber}`);
      } else {
        transaction.status = 'failed';
        console.error('[BlockchainAnchor] Transaction failed');
      }

      return transaction;

    } catch (error) {
      console.error('[BlockchainAnchor] Failed to anchor Merkle root:', error);
      return null;
    }
  }

  /**
   * Verify a Merkle root on the blockchain
   */
  async verifyAnchor(merkleRoot: string): Promise<boolean> {
    if (!this.contract) {
      console.warn('[BlockchainAnchor] Contract not initialized');
      return false;
    }

    try {
      const isValid = await this.contract.verifyAnchor(merkleRoot);
      console.log(`[BlockchainAnchor] Anchor verification result: ${isValid}`);
      return isValid;
    } catch (error) {
      console.error('[BlockchainAnchor] Failed to verify anchor:', error);
      return false;
    }
  }

  /**
   * Get the last anchored Merkle root
   */
  async getLastAnchor(): Promise<{ root: string; messageCount: number; timestamp: number } | null> {
    if (!this.contract) {
      console.warn('[BlockchainAnchor] Contract not initialized');
      return null;
    }

    try {
      const [root, messageCount, timestamp] = await this.contract.getLastAnchor();
      return {
        root,
        messageCount: Number(messageCount),
        timestamp: Number(timestamp)
      };
    } catch (error) {
      console.error('[BlockchainAnchor] Failed to get last anchor:', error);
      return null;
    }
  }

  /**
   * Get anchor status
   */
  getAnchorStatus(): AnchorStatus {
    return { ...this.anchorStatus };
  }

  /**
   * Get pending transactions
   */
  getPendingTransactions(): AnchorTransaction[] {
    return [...this.anchorStatus.pendingTransactions];
  }

  /**
   * Get confirmed transactions
   */
  getConfirmedTransactions(): AnchorTransaction[] {
    return [...this.anchorStatus.confirmedTransactions];
  }

  /**
   * Check if anchoring is available
   */
  isAnchoringAvailable(): boolean {
    return !!(this.contract && this.wallet && this.provider);
  }

  /**
   * Get network information
   */
  async getNetworkInfo(): Promise<{
    chainId: number;
    blockNumber: number;
    gasPrice: string;
    walletAddress?: string;
  } | null> {
    if (!this.provider) {
      return null;
    }

    try {
      const network = await this.provider.getNetwork();
      const blockNumber = await this.provider.getBlockNumber();
      const gasPrice = await this.provider.getFeeData().then(fee => fee.gasPrice || ethers.parseUnits('20', 'gwei'));

      return {
        chainId: Number(network.chainId),
        blockNumber,
        gasPrice: ethers.formatUnits(gasPrice, 'gwei'),
        walletAddress: this.wallet?.address
      };
    } catch (error) {
      console.error('[BlockchainAnchor] Failed to get network info:', error);
      return null;
    }
  }

  /**
   * Estimate gas for anchoring
   */
  async estimateGasForAnchor(messages: ChatMessage[]): Promise<number | null> {
    if (!this.contract) {
      return null;
    }

    try {
      this.merkleTree.addMessages(messages);
      const root = this.merkleTree.getRoot();
      
      const gasEstimate = await this.contract.anchorMessageRoot.estimateGas(root, messages.length);
      return Number(gasEstimate);
    } catch (error) {
      console.error('[BlockchainAnchor] Failed to estimate gas:', error);
      return null;
    }
  }

  /**
   * Update configuration
   */
  async updateConfig(newConfig: Partial<BlockchainConfig>): Promise<void> {
    this.config = { ...this.config, ...newConfig };
    await this.initializeProvider();
  }

  /**
   * Listen for anchor events
   */
  startEventListener(): void {
    if (!this.contract) {
      console.warn('[BlockchainAnchor] Contract not initialized for event listening');
      return;
    }

    this.contract.on('MessageRootAnchored', (root, messageCount, timestamp) => {
      console.log(`[BlockchainAnchor] New anchor event: root=${root}, count=${messageCount}, time=${timestamp}`);
      
      // Update status
      this.anchorStatus.lastAnchored = Number(timestamp);
      this.anchorStatus.totalAnchors++;
    });

    console.log('[BlockchainAnchor] Started listening for anchor events');
  }

  /**
   * Stop event listener
   */
  stopEventListener(): void {
    if (this.contract) {
      this.contract.removeAllListeners('MessageRootAnchored');
      console.log('[BlockchainAnchor] Stopped listening for anchor events');
    }
  }
}
