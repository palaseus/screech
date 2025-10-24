#!/usr/bin/env node

console.log('🧹 Clearing chat logs...');

async function clearChatLogs() {
  try {
    const response = await fetch('http://localhost:3001/clear-chat-logs', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json'
      }
    });

    if (response.ok) {
      const data = await response.json();
      console.log(`✅ Successfully cleared ${data.clearedCount} chat messages`);
      console.log(`📝 ${data.message}`);
    } else {
      const errorData = await response.json();
      console.log(`❌ Error: ${errorData.error || 'Failed to clear chat logs'}`);
    }
  } catch (error) {
    console.log(`❌ Error connecting to backend: ${error.message}`);
    console.log('💡 Make sure the backend server is running (npm start)');
  }
}

clearChatLogs();
