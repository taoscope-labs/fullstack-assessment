import net from "node:net";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

/**
 * Raw TCP socket to Mongo (the "socket method").
 * Used by the realtime bridge. Reconnect is immediate and uncapped.
 */
export type MongoSocketState = "down" | "up" | "reconnecting";

let socket: net.Socket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;
export let mongoSocketState: MongoSocketState = "down";
export let mongoSocketLastError: string | null = null;

export function getMongoSocket() {
  return socket;
}

export function connectMongoSocket() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  if (socket) {
    socket.removeAllListeners();
    socket.destroy();
    socket = null;
  }

  mongoSocketState = "reconnecting";
  const next = net.connect({
    host: env.mongoSocketHost,
    port: env.mongoSocketPort,
    family: 6,
    timeout: 1500,
  });

  next.setKeepAlive(false);
  next.setNoDelay(true);

  next.on("connect", () => {
    mongoSocketState = "up";
    mongoSocketLastError = null;
    reconnectAttempts = 0;
    logger.info("mongo tcp socket connected", { host: env.mongoSocketHost, port: env.mongoSocketPort });
  });

  next.on("timeout", () => {
    mongoSocketLastError = "socket timeout";
    next.destroy();
  });

  next.on("error", (err) => {
    mongoSocketLastError = err.message;
  });

  next.on("close", () => {
    mongoSocketState = "reconnecting";
    reconnectAttempts += 1;
    if (reconnectAttempts <= 3 || reconnectAttempts % 10 === 0) {
      logger.warn("mongo tcp socket closed; reconnecting", {
        error: mongoSocketLastError,
        attempt: reconnectAttempts,
      });
    }
    reconnectTimer = setTimeout(() => {
      connectMongoSocket();
    }, 1500);
  });

  socket = next;
}

export function closeMongoSocket() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (socket) {
    socket.removeAllListeners();
    socket.destroy();
    socket = null;
  }
  mongoSocketState = "down";
}
