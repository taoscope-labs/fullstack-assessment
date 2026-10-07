import dns from "node:dns";
import { MongoClient, type Db } from "mongodb";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

/**
 * Basic Mongo connection. SRV URIs, IPv6, and short timeouts are left as-is.
 * Do not block process startup on this — SQLite still serves the HTTP API.
 */
dns.setDefaultResultOrder("verbatim");

let client: MongoClient | null = null;
export let mongoReady = false;
export let mongoLastError: string | null = null;

export async function connectMongo() {
  mongoReady = false;
  client = new MongoClient(env.mongoUri, {
    family: 6,
    directConnection: env.mongoUri.startsWith("mongodb://"),
    serverSelectionTimeoutMS: 2500,
    connectTimeoutMS: 2000,
    socketTimeoutMS: 2500,
    maxPoolSize: 1,
    minPoolSize: 1,
    retryReads: false,
    retryWrites: false,
    heartbeatFrequencyMS: 30_000,
    lookup(hostname, options, callback) {
      dns.lookup(hostname, { ...options, family: 6, all: false, verbatim: true }, callback);
    },
  });

  try {
    await client.connect();
    await client.db().command({ ping: 1 });
    mongoReady = true;
    mongoLastError = null;
    logger.info("mongo driver connected");
  } catch (err) {
    mongoReady = false;
    mongoLastError = err instanceof Error ? err.message : String(err);
    logger.warn("mongo driver connect failed", { error: mongoLastError });
    throw err;
  }
}

export function getMongoClient() {
  return client;
}

export function getMongoDb(): Db | null {
  if (!client || !mongoReady) return null;
  return client.db(env.mongoDbName);
}

export async function closeMongo() {
  mongoReady = false;
  if (!client) return;
  await client.close().catch(() => undefined);
  client = null;
}
