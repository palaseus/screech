import { useState } from 'react';
import { ChatMessage } from '@p2p-e2ee-chat/shared';

interface ChatWindowProps {
  messages: ChatMessage[];
  onSendMessage: (message: string) => void;
  isConnected: boolean;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({ messages, onSendMessage, isConnected }) => {
  const [inputMessage, setInputMessage] = useState('');

  const handleSend = () => {
    if (inputMessage.trim() && isConnected) {
      onSendMessage(inputMessage.trim());
      setInputMessage('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="chat-window">
      <div className="chat-header">
        <h2>P2P E2EE Chat</h2>
        <div className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
          {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
        </div>
      </div>
      
      <div className="messages-container">
        {messages.length === 0 ? (
          <div className="no-messages">
            <p>No messages yet. Start a conversation!</p>
          </div>
        ) : (
          messages.map((message, index) => (
            <div key={index} className="message">
              <div className="message-header">
                <span className="sender">{message.senderId}</span>
                <span className="timestamp">
                  {new Date(message.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <div className="message-content">
                {message.encryptedContent ? 
                  (() => {
                    try {
                      // Handle different types of encryptedContent
                      let content;
                      if (Array.isArray(message.encryptedContent)) {
                        content = new Uint8Array(message.encryptedContent);
                      } else if (message.encryptedContent && typeof message.encryptedContent === 'object') {
                        // Handle case where it's an object with numeric keys (from JSON serialization)
                        content = new Uint8Array(Object.values(message.encryptedContent));
                      } else {
                        content = message.encryptedContent;
                      }
                      return new TextDecoder().decode(content);
                    } catch (error) {
                      console.error('Error decoding message content:', error);
                      return 'Error decoding message';
                    }
                  })() : 
                  'No content'
                }
              </div>
            </div>
          ))
        )}
      </div>
      
      <div className="message-input-container">
        <div className="message-input-form">
          <textarea
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={isConnected ? "Type a message..." : "Connect to start chatting"}
            disabled={!isConnected}
            className="message-input"
            rows={3}
          />
          <button onClick={handleSend} disabled={!isConnected || !inputMessage.trim()} className="send-button">
            Send
          </button>
        </div>
      </div>
    </div>
  );
};
