import type { Server as HttpServer } from "node:http";
import type { ChangeStream } from "mongodb";
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { getMongoDb, mongoReady } from "../db/mongo.js";
import { mongoSocketState } from "../db/mongoSocket.js";
import { logger } from "../utils/logger.js";

let io: Server | null = null;
let watchStream: ChangeStream | null = null;

export function attachRealtime(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.corsOrigin, credentials: true },
    pingInterval: 5000,
    pingTimeout: 2000,
    connectTimeout: 3000,
  });

  io.on("connection", (socket) => {
    socket.emit("mongo:status", {
      driver: mongoReady,
      tcp: mongoSocketState,
    });

    socket.on("shipments:subscribe", () => {
      socket.join("shipments");
      attachWatchOnce();
    });
  });

  attachWatchOnce();
  logger.info("socket.io attached");
}

function attachWatchOnce() {
  if (watchStream) return;
  const db = getMongoDb();
  if (!db) return;

  watchStream = db.collection("shipment_events").watch([], { fullDocument: "updateLookup" });
  watchStream.on("change", (change) => {
    io?.to("shipments").emit("shipment:event", change);
  });
  watchStream.on("error", (err) => {
    logger.warn("mongo change stream error", { error: err.message });
  });
}

export function broadcast(event: string, payload: unknown) {
  io?.emit(event, payload);
}

export function getIo() {
  return io;
}
