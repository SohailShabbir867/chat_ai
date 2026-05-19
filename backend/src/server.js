import app, { setupRoutes } from "./app.js";
import config from "./config.js";
import logger from "./logger.js";
import { initDb } from "./db.js";

async function start() {
  logger.info("Starting Chat AI Backend...");

  // 1. Validate critical config
  if (!config.jwtSecret || config.jwtSecret.length < 32) {
    logger.error("FATAL: JWT_SECRET must be at least 32 characters for security.");
    process.exit(1);
  }

  try {
    // 2. Initialize Database
    const db = await initDb();

    // 3. Setup Routes with DB instance
    setupRoutes(db);

    // 4. Start Server
    const { port } = config;
    app.listen(port, () => {
      logger.info(`--- Chat AI API is ready ---`);
      logger.info(`Port:    ${port}`);
      logger.info(`Env:     ${process.env.NODE_ENV || "development"}`);
      logger.info(`Health:  http://localhost:${port}/api/health`);
    });
  } catch (error) {
    logger.error("Failed to start application:", error);
    process.exit(1);
  }
}

// Handle unhandled promise rejections
process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at:", promise, "reason:", reason);
});

start();
