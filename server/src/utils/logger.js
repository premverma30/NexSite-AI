import winston from "winston";

const consoleTransport = new winston.transports.Console();
const transports = process.env.NODE_ENV === "production"
  ? [consoleTransport]
  : [
      new winston.transports.File({ filename: "logs/error.log", level: "error" }),
      new winston.transports.File({ filename: "logs/combined.log" }),
      consoleTransport,
    ];

const logger = winston.createLogger({
  level: process.env.NODE_ENV === "production" ? "info" : "debug",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: "nexsite-api" },
  transports,
});

export default logger;
