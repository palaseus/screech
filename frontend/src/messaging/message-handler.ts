import { Libp2p } from 'libp2p';
import { ChatMessage } from '@p2p-e2ee-chat/shared';
import { MessageRouter } from './message-router';
import { MessageLog } from '../storage/message-log';
import { EventEmitter } from 'events';

export class MessageHandler extends EventEmitter {
  private libp2p: Libp2p;
  private messageRouter: MessageRouter;
  private messageLog: MessageLog;
  private messageQueue: Map<string, ChatMessage[]> = new Map();

  constructor(libp2p: Libp2p, messageRouter: MessageRouter, messageLog: MessageLog) {
    super();
    this.libp2p = libp2p;
    this.messageRouter = messageRouter;
    this.messageLog = messageLog;

    this.messageRouter.on('message:routed', this.handleRoutedMessage);
  }

  async sendMessage(recipientId: string, content: string): Promise<void> {
    const encryptedContent = new TextEncoder().encode(`ENCRYPTED(${content})`);

    const message: ChatMessage = {
      id: `${this.libp2p.peerId.toString()}-${Date.now()}`,
      senderId: this.libp2p.peerId.toString(),
      recipientId: recipientId,
      encryptedContent: encryptedContent,
      timestamp: Date.now(),
      messageType: 'text',
    };

    const topic = `p2p-chat-messages`;

    try {
      await this.messageRouter.publish(topic, message);
      await this.messageLog.addMessage(message);
      this.emit('message:sent', message);
      console.log(`[MessageHandler] Sent message to ${recipientId}: ${content}`);
    } catch (error) {
      console.error(`[MessageHandler] Failed to send message to ${recipientId}:`, error);
      this.queueMessage(recipientId, message);
    }
  }

  private handleRoutedMessage = async (message: ChatMessage, topic: string) => {
    const decryptedContent = new TextDecoder().decode(message.encryptedContent).replace('ENCRYPTED(', '').replace(')', '');

    console.log(`[MessageHandler] Received message from ${message.senderId} on topic ${topic}: ${decryptedContent}`);
    await this.messageLog.addMessage(message);
    this.emit('message:received', { ...message, decryptedContent });
  };

  private queueMessage(recipientId: string, message: ChatMessage) {
    if (!this.messageQueue.has(recipientId)) {
      this.messageQueue.set(recipientId, []);
    }
    this.messageQueue.get(recipientId)?.push(message);
    console.log(`[MessageHandler] Queued message for ${recipientId}. Queue size: ${this.messageQueue.get(recipientId)?.length}`);
  }

  async retryQueuedMessages(recipientId: string) {
    const queue = this.messageQueue.get(recipientId);
    if (queue && queue.length > 0) {
      console.log(`[MessageHandler] Retrying ${queue.length} queued messages for ${recipientId}`);
      this.messageQueue.set(recipientId, []);

      for (const message of queue) {
        try {
          const topic = `p2p-chat-messages`;
          await this.messageRouter.publish(topic, message);
          await this.messageLog.addMessage(message);
          this.emit('message:sent', message);
        } catch (error) {
          console.warn(`[MessageHandler] Failed to retry message ${message.id} for ${recipientId}, re-queueing.`, error);
          this.queueMessage(recipientId, message);
        }
      }
    }
  }
}