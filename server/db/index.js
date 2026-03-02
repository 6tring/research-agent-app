import mongoose from 'mongoose';

// Module-scoped connection state — replaces a class-based singleton.
// Node.js caches modules after the first import, so every file that
// imports this module shares the same connection.
let isConnected = false;

async function connectDatabase() {
  if (isConnected) return;
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/research_agent_db';
  await mongoose.connect(uri);
  isConnected = true;
  console.log('MongoDB connected');
}

async function disconnectDatabase() {
  if (!isConnected) return;
  await mongoose.disconnect();
  isConnected = false;
  console.log('MongoDB disconnected');
}

function getConnection() {
  return mongoose.connection;
}

export { connectDatabase, disconnectDatabase, getConnection };
