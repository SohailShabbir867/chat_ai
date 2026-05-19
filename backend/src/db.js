import { MongoClient } from "mongodb";
import config from "./config.js";
import logger from "./logger.js";

let cachedClient;

export async function initDb() {
  const { uri, dbName } = config.mongo;

  if (!uri) {
    throw new Error("MONGODB_URI is required in configuration");
  }

  if (!cachedClient) {
    logger.info(`Connecting to MongoDB at ${uri.replace(/:([^:@]{1,})@/, ":****@")}...`);
    
    let retryCount = 0;
    const maxRetries = 5;

    while (retryCount < maxRetries) {
      try {
        cachedClient = new MongoClient(uri, {
          maxPoolSize: 50,
          minPoolSize: 5,
          maxIdleTimeMS: 300000,
          connectTimeoutMS: 10000,
          serverSelectionTimeoutMS: 5000,
        });
        await cachedClient.connect();
        logger.info("MongoDB connected successfully");
        break;
      } catch (error) {
        retryCount++;
        logger.error(`MongoDB connection attempt ${retryCount} failed: ${error.message}`);
        if (retryCount >= maxRetries) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }

  const db = cachedClient.db(dbName);

  try {
    await db.collection("users").createIndex({ email: 1 }, { unique: true });
    await db.collection("chats").createIndex({ userId: 1, createdAt: -1 });
    await db.collection("messages").createIndex({ chatId: 1, createdAt: 1 });
  } catch (error) {
    logger.warn("Failed to ensure indexes, but continuing...", error.message);
  }

  return db;
}
