import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

/** Basic client: websocket-only, no reconnection. */
export function getLiveSocket() {
  if (!socket) {
    socket = io({
      path: "/socket.io",
      transports: ["websocket"],
      reconnection: false,
      timeout: 2500,
    });
  }
  return socket;
}
