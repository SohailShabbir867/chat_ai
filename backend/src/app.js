import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { ObjectId } from "mongodb";
import config from "./config.js";
import logger from "./logger.js";
import { createToken, requireAuth } from "./auth.js";
import { generateReply } from "./ai-client.js";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

// --- Middleware ---

app.use(
  helmet({
    crossOriginResourcePolicy: false,
    contentSecurityPolicy: false,
  }),
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no origin (like mobile apps or curl)
      if (!origin) return callback(null, true);
      
      if (config.cors.allowedOrigins.includes(origin) || config.cors.allowedOrigins.includes("*")) {
        return callback(null, true);
      }
      
      logger.warn(`CORS blocked origin: ${origin}`);
      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
  }),
);

const globalLimiter = rateLimit({
  windowMs: config.limits.rateWindowMs,
  max: config.limits.rateMaxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});

const authLimiter = rateLimit({
  windowMs: config.limits.rateWindowMs,
  max: config.limits.authRateMaxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many auth attempts. Please try again later." },
});

app.use(globalLimiter);
app.use(express.json({ limit: "20kb" }));

// --- Helpers ---

function parseObjectId(id) {
  if (!ObjectId.isValid(id)) return null;
  return new ObjectId(id);
}

const authMiddleware = requireAuth();

// --- Routes ---

export function setupRoutes(db) {
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", uptime: process.uptime() });
  });

  app.post("/api/auth/register", authLimiter, async (req, res, next) => {
    try {
      const { name, email, password } = req.body;

      if (!name || !email || !password) {
        return res.status(400).json({ error: "Name, email and password are required" });
      }

      if (!/^\S+@\S+\.\S+$/.test(email)) {
        return res.status(400).json({ error: "Invalid email format" });
      }

      if (String(password).length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters" });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const existing = await db.collection("users").findOne({ email: normalizedEmail });
      
      if (existing) {
        return res.status(409).json({ error: "Email already registered" });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const insertResult = await db.collection("users").insertOne({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        createdAt: new Date(),
      });

      const userId = insertResult.insertedId.toString();
      const token = createToken(userId);
      
      logger.info(`New user registered: ${normalizedEmail}`);
      
      return res.status(201).json({
        token,
        user: { id: userId, name: name.trim(), email: normalizedEmail },
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/auth/login", authLimiter, async (req, res, next) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }

      const user = await db.collection("users").findOne({ email: email.toLowerCase().trim() });

      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const isValid = await bcrypt.compare(password, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const token = createToken(user._id.toString());
      
      logger.info(`User logged in: ${user.email}`);
      
      return res.json({
        token,
        user: { id: user._id.toString(), name: user.name, email: user.email },
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/models", authMiddleware, (_req, res) => {
    const models = [];
    const ollamaDefault = config.ai.ollamaModel;

    models.push({
      key: "ollama-local",
      label: `Ollama Local (${ollamaDefault})`,
      provider: "ollama",
      model: ollamaDefault,
    });

    if (config.ai.groqApiKey) {
      models.push({
        key: "groq-fast",
        label: `Groq Fast (${config.ai.groqModel})`,
        provider: "groq",
        model: config.ai.groqModel,
      });
    }

    const defaultModelKey = models.find((m) => m.key === "ollama-local") ? "ollama-local" : models[0]?.key;

    res.json({ models, defaultModelKey });
  });

  app.get("/api/chats", authMiddleware, async (req, res, next) => {
    try {
      const chats = await db
        .collection("chats")
        .aggregate([
          { $match: { userId: req.userId } },
          { $sort: { createdAt: -1 } },
          {
            $lookup: {
              from: "messages",
              let: { chatId: "$_id" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$chatId", "$$chatId"] },
                        { $eq: ["$role", "user"] },
                      ],
                    },
                  },
                },
                { $count: "count" },
              ],
              as: "messageCount",
            },
          },
          {
            $project: {
              id: { $toString: "$_id" },
              title: 1,
              created_at: "$createdAt",
              user_message_count: {
                $ifNull: [{ $arrayElemAt: ["$messageCount.count", 0] }, 0],
              },
              _id: 0,
            },
          },
        ])
        .toArray();

      return res.json({
        chats,
        maxChatsPerUser: config.limits.maxChatsPerUser,
        maxUserMessagesPerChat: config.limits.maxUserMessagesPerChat,
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/chats", authMiddleware, async (req, res, next) => {
    try {
      const count = await db.collection("chats").countDocuments({ userId: req.userId });
      
      if (count >= config.limits.maxChatsPerUser) {
        return res.status(409).json({
          code: "MAX_CHATS_REACHED",
          error: `You reached the limit of ${config.limits.maxChatsPerUser} chats.`,
        });
      }

      const rawTitle = String(req.body?.title || "New Chat").trim();
      const title = rawTitle.length > 60 ? `${rawTitle.slice(0, 57)}...` : rawTitle;

      const insertResult = await db.collection("chats").insertOne({
        userId: req.userId,
        title: title || "New Chat",
        createdAt: new Date(),
      });

      return res.status(201).json({
        chat: {
          id: insertResult.insertedId.toString(),
          title: title || "New Chat",
        },
      });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/chats/:chatId", authMiddleware, async (req, res, next) => {
    try {
      const chatId = parseObjectId(req.params.chatId);
      if (!chatId) return res.status(400).json({ error: "Invalid chat id" });

      const result = await db.collection("chats").deleteOne({ _id: chatId, userId: req.userId });

      if (result.deletedCount === 0) {
        return res.status(404).json({ error: "Chat not found" });
      }

      await db.collection("messages").deleteMany({ chatId });
      return res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/chats/:chatId/messages", authMiddleware, async (req, res, next) => {
    try {
      const chatId = parseObjectId(req.params.chatId);
      if (!chatId) return res.status(400).json({ error: "Invalid chat id" });

      const chat = await db.collection("chats").findOne({ _id: chatId, userId: req.userId });
      if (!chat) return res.status(404).json({ error: "Chat not found" });

      const messages = await db
        .collection("messages")
        .find({ chatId })
        .sort({ createdAt: 1 })
        .toArray();

      const normalizedMessages = messages.map((m) => ({
        id: m._id.toString(),
        role: m.role,
        content: m.content,
        created_at: m.createdAt,
      }));

      return res.json({
        messages: normalizedMessages,
        maxUserMessagesPerChat: config.limits.maxUserMessagesPerChat,
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/chats/:chatId/messages", authMiddleware, async (req, res, next) => {
    try {
      const chatId = parseObjectId(req.params.chatId);
      if (!chatId) return res.status(400).json({ error: "Invalid chat id" });

      const content = String(req.body?.content || "").trim();
      const modelKey = String(req.body?.modelKey || "").trim();

      if (!content) return res.status(400).json({ error: "Message content is required" });

      const chat = await db.collection("chats").findOne({ _id: chatId, userId: req.userId });
      if (!chat) return res.status(404).json({ error: "Chat not found" });

      const usedMessages = await db.collection("messages").countDocuments({ chatId, role: "user" });

      if (usedMessages >= config.limits.maxUserMessagesPerChat) {
        return res.status(409).json({
          code: "CHAT_LIMIT_REACHED",
          error: `Chat limit of ${config.limits.maxUserMessagesPerChat} messages reached.`,
        });
      }

      await db.collection("messages").insertOne({
        chatId,
        role: "user",
        content,
        createdAt: new Date(),
      });

      const history = await db
        .collection("messages")
        .find({ chatId })
        .sort({ createdAt: 1 })
        .limit(40)
        .project({ _id: 0, role: 1, content: 1 })
        .toArray();

      // Find selected model config
      const catalog = {
        models: [
          { key: "ollama-local", provider: "ollama", model: config.ai.ollamaModel },
          { key: "groq-fast", provider: "groq", model: config.ai.groqModel }
        ]
      };
      const selectedModel = catalog.models.find(m => m.key === modelKey) || catalog.models[0];

      const reply = await generateReply({
        message: content,
        history,
        userId: req.userId,
        chatId: chatId.toString(),
        modelConfig: selectedModel,
      });

      const assistantInsert = await db.collection("messages").insertOne({
        chatId,
        role: "assistant",
        content: reply || "I'm sorry, I couldn't generate a response.",
        createdAt: new Date(),
      });

      return res.status(201).json({
        userMessage: { role: "user", content },
        assistantMessage: {
          id: assistantInsert.insertedId.toString(),
          role: "assistant",
          content: reply,
        },
        remainingUserMessages: config.limits.maxUserMessagesPerChat - (usedMessages + 1),
      });
    } catch (error) {
      logger.error("Message processing failed:", error);
      res.status(500).json({ error: "AI processing failed. Please try again later." });
    }
  });

  // --- Error Handling ---

  app.use((error, _req, res, _next) => {
    if (error?.type === "entity.too.large") {
      return res.status(413).json({ error: "Payload too large" });
    }
    if (error?.message?.includes("Origin not allowed by CORS")) {
      return res.status(403).json({ error: "Access denied: CORS origin not allowed" });
    }
    
    logger.error("Unhandled API error:", error);
    return res.status(500).json({ error: "Internal server error" });
  });
}

export default app;
