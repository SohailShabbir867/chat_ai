const logger = {
  info: (msg, data) => console.log(`[INFO] ${msg}`, data ? JSON.stringify(data) : ""),
  error: (msg, error) => {
    console.error(`[ERROR] ${msg}`);
    if (error?.stack) {
      console.error(error.stack);
    } else if (error) {
      console.error(error);
    }
  },
  warn: (msg, data) => console.warn(`[WARN] ${msg}`, data ? JSON.stringify(data) : ""),
  debug: (msg, data) => {
    if (process.env.NODE_ENV === "development") {
      console.debug(`[DEBUG] ${msg}`, data ? JSON.stringify(data) : "");
    }
  },
};

export default logger;
