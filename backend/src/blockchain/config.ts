import { BlockchainAnchorService } from './anchor-service';

/**
 * Blockchain Configuration
 * Manages blockchain service configuration and initialization
 */

export interface BlockchainConfig {
  enabled: boolean;
  network: 'ethereum' | 'polygon' | 'testnet';
  contractAddress?: string;
  privateKey?: string;
  rpcUrl?: string;
  gasPrice?: string;
  gasLimit?: number;
}

export class BlockchainConfigManager {
  private config: BlockchainConfig;

  constructor() {
    // Default configuration
    this.config = {
      enabled: process.env.BLOCKCHAIN_ENABLED === 'true',
      network: (process.env.BLOCKCHAIN_NETWORK as any) || 'testnet',
      contractAddress: process.env.BLOCKCHAIN_CONTRACT_ADDRESS,
      privateKey: process.env.BLOCKCHAIN_PRIVATE_KEY,
      rpcUrl: process.env.BLOCKCHAIN_RPC_URL,
      gasPrice: process.env.BLOCKCHAIN_GAS_PRICE || '20000000000', // 20 gwei
      gasLimit: parseInt(process.env.BLOCKCHAIN_GAS_LIMIT || '21000')
    };

    console.log('[BlockchainConfig] Initialized with config:', {
      enabled: this.config.enabled,
      network: this.config.network,
      hasContract: !!this.config.contractAddress,
      hasPrivateKey: !!this.config.privateKey
    });
  }

  /**
   * Get current configuration
   */
  getConfig(): BlockchainConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<BlockchainConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('[BlockchainConfig] Configuration updated');
  }

  /**
   * Validate configuration
   */
  validateConfig(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (this.config.enabled) {
      if (!this.config.network) {
        errors.push('Network is required when blockchain is enabled');
      }

      if (this.config.network !== 'testnet' && !this.config.privateKey) {
        errors.push('Private key is required for mainnet networks');
      }

      if (this.config.network !== 'testnet' && !this.config.rpcUrl) {
        errors.push('RPC URL is required for mainnet networks');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Get network-specific configuration
   */
  getNetworkConfig() {
    const networkConfigs = {
      ethereum: {
        chainId: 1,
        name: 'Ethereum Mainnet',
        rpcUrl: this.config.rpcUrl || 'https://mainnet.infura.io/v3/YOUR_PROJECT_ID',
        blockExplorer: 'https://etherscan.io'
      },
      polygon: {
        chainId: 137,
        name: 'Polygon Mainnet',
        rpcUrl: this.config.rpcUrl || 'https://polygon-rpc.com',
        blockExplorer: 'https://polygonscan.com'
      },
      testnet: {
        chainId: 1337,
        name: 'Local Testnet',
        rpcUrl: this.config.rpcUrl || 'http://localhost:8545',
        blockExplorer: 'http://localhost:8080'
      }
    };

    return networkConfigs[this.config.network];
  }

  /**
   * Check if blockchain features are available
   */
  isBlockchainAvailable(): boolean {
    const validation = this.validateConfig();
    return this.config.enabled && validation.valid;
  }

  /**
   * Get environment variables for blockchain setup
   */
  getEnvironmentVariables(): Record<string, string> {
    return {
      BLOCKCHAIN_ENABLED: this.config.enabled.toString(),
      BLOCKCHAIN_NETWORK: this.config.network,
      BLOCKCHAIN_CONTRACT_ADDRESS: this.config.contractAddress || '',
      BLOCKCHAIN_PRIVATE_KEY: this.config.privateKey || '',
      BLOCKCHAIN_RPC_URL: this.config.rpcUrl || '',
      BLOCKCHAIN_GAS_PRICE: this.config.gasPrice || '',
      BLOCKCHAIN_GAS_LIMIT: this.config.gasLimit?.toString() || ''
    };
  }
}
