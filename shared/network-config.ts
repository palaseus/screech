export interface NetworkConfig {
  bootstrap: {
    nodes: string[];
    enabled: boolean;
    timeout: number;
  };
  discovery: {
    dht: { enabled: boolean; interval: number };
    mdns: { enabled: boolean; interval: number };
    maxPeers: number;
  };
  routing: {
    ttl: number;
    floodDelay: number;
    multiHopEnabled: boolean;
  };
  sync: {
    interval: number;
    batchSize: number;
    maxOfflineTime: number;
  };
  privacy: {
    onionRouting: boolean;
    relayForwarding: boolean;
  };
}