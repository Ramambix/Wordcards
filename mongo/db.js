const mongoose = require('mongoose');

async function connectMongo() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI не задан в .env');
  }

  mongoose.set('strictQuery', true);

  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 20000 });
      console.log('MongoDB connected');
      return;
    } catch (error) {
      lastError = error;
      console.error(`MongoDB попытка ${attempt}/3:`, error.message);
    }
  }

  throw lastError;
}

module.exports = { connectMongo, mongoose };
