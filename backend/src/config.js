import "dotenv/config";

const config = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET,
  mongo: {
    uri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017",
    dbName: process.env.MONGODB_DB_NAME || "chat_ai",
  },
  cors: {
    allowedOrigins: (
      process.env.FRONTEND_ORIGINS ||
      process.env.FRONTEND_ORIGIN ||
      "http://localhost:5173"
    )
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  },
  limits: {
    rateWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
    rateMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 200),
    authRateMaxRequests: Number(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS || 20),
    maxChatsPerUser: Number(process.env.MAX_CHATS_PER_USER || 10),
    maxUserMessagesPerChat: Number(process.env.MAX_USER_MESSAGES_PER_CHAT || 20),
  },
  ai: {
    n8nWebhookUrl: process.env.N8N_WEBHOOK_URL,
    ollamaUrl: process.env.OLLAMA_URL,
    ollamaModel: process.env.OLLAMA_MODEL || "llama3.1:8b",
    groqApiKey: process.env.GROQ_API_KEY,
    groqModel: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
    groqBaseUrl: process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1",
    systemPrompt: process.env.SYSTEM_PROMPT || "You are a helpful assistant.",
  },
};

export default config;
