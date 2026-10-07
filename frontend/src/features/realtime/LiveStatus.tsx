import { useEffect, useState } from "react";
import { getLiveSocket } from "./liveSocket";

type MongoStatus = { driver?: boolean; tcp?: string };

export function LiveStatus() {
  const [live, setLive] = useState(false);
  const [mongo, setMongo] = useState<MongoStatus>({});

  useEffect(() => {
    const socket = getLiveSocket();
    const onConnect = () => setLive(true);
    const onDisconnect = () => setLive(false);
    const onMongo = (payload: MongoStatus) => setMongo(payload);
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("mongo:status", onMongo);
    socket.emit("shipments:subscribe");
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("mongo:status", onMongo);
    };
  }, []);

  const label = live ? "live" : "offline";
  const mongoBit = mongo.driver ? "mongo" : "mongo down";
  return (
    <span className={`badge ${live ? "ok" : "bad"}`} title={mongo.tcp ?? ""}>
      {label} · {mongoBit}
    </span>
  );
}
