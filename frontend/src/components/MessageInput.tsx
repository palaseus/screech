import React, { useState } from 'react';

interface MessageInputProps {
  onSendMessage: (message: string) => void;
  isConnected: boolean;
}

export const MessageInput: React.FC<MessageInputProps> = ({ onSendMessage, isConnected }) => {
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim() && isConnected) {
      onSendMessage(message.trim());
      setMessage('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="message-input-form">
      <div className="input-group">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={isConnected ? "Type your message..." : "Connect to start chatting"}
          disabled={!isConnected}
          className="message-input-field"
        />
        <button 
          type="submit" 
          disabled={!isConnected || !message.trim()}
          className="send-button"
        >
          Send
        </button>
      </div>
    </form>
  );
};
