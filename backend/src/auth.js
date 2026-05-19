import jwt from "jsonwebtoken";
import config from "./config.js";

export function createToken(userId) {
  return jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: "7d" });
}

export function requireAuth() {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || "";
    
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing or malformed Authorization header" });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({ error: "Unauthorized: Token missing" });
    }

    try {
      const payload = jwt.verify(token, config.jwtSecret);
      req.userId = String(payload.sub);
      return next();
    } catch (error) {
      const message = error.name === "TokenExpiredError" ? "Token expired" : "Invalid token";
      return res.status(401).json({ error: message });
    }
  };
}
