import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { createClient, type RedisClientType } from "redis";
import { WebSocket, WebSocketServer } from "ws";
import { Ball } from "./models/Ball.js";

type Client = {
  ws: WebSocket;
  matchId: string;
  last: number;
  buffer: any[];
  replaying: boolean;
  alive: boolean;
};

type RealtimeEvent = {
  instanceId: string;
  matchId: string;
  type: "ball" | "message";
  payload: any;
};

const rooms = new Map<string, Set<Client>>();
const redisChannel = "krikbuzz:realtime:v1";
const instanceId = randomUUID();
let current: WebSocketServer | null = null;
let heartbeat: NodeJS.Timeout | null = null;
let redisPublisher: RedisClientType | null = null;
let redisSubscriber: RedisClientType | null = null;

function send(client: Client, payload: any) {
  if (client.ws.readyState === WebSocket.OPEN) {
    client.ws.send(JSON.stringify(payload));
  }
}

function publishLocalBall(matchId: string, ball: any) {
  for (const client of rooms.get(matchId) ?? []) {
    if (client.replaying) {
      client.buffer.push(ball);
    } else if (ball.seq > client.last) {
      send(client, { type: "ball", ...ball });
      client.last = ball.seq;
    }
  }
}

function publishLocalMessage(matchId: string, message: any) {
  for (const client of rooms.get(matchId) ?? []) {
    send(client, message);
  }
}

function publishRemote(event: Omit<RealtimeEvent, "instanceId">) {
  if (!redisPublisher?.isReady) return;
  void redisPublisher
    .publish(redisChannel, JSON.stringify({ ...event, instanceId }))
    .catch((error) => console.error("Redis realtime publish failed", error));
}

export async function connectRealtimeRedis(url = process.env.REDIS_URL) {
  if (!url) return;

  const publisher = createClient({ url });
  const subscriber = publisher.duplicate();
  publisher.on("error", (error) => console.error("Redis publisher error", error));
  subscriber.on("error", (error) => console.error("Redis subscriber error", error));

  await Promise.all([publisher.connect(), subscriber.connect()]);
  await subscriber.subscribe(redisChannel, (raw) => {
    let event: RealtimeEvent;
    try {
      event = JSON.parse(raw) as RealtimeEvent;
    } catch {
      return;
    }
    if (event.instanceId === instanceId) return;
    if (event.type === "ball") publishLocalBall(event.matchId, event.payload);
    else publishLocalMessage(event.matchId, event.payload);
  });

  redisPublisher = publisher;
  redisSubscriber = subscriber;
}

export async function closeRealtimeRedis() {
  const clients = [redisPublisher, redisSubscriber].filter(Boolean);
  redisPublisher = null;
  redisSubscriber = null;
  await Promise.allSettled(clients.map((client) => client!.quit()));
}

export function publishBall(matchId: string, ball: any) {
  publishLocalBall(matchId, ball);
  publishRemote({ matchId, type: "ball", payload: ball });
}

export function publishMessage(matchId: string, message: any) {
  publishLocalMessage(matchId, message);
  publishRemote({ matchId, type: "message", payload: message });
}

export async function deliverReplay(client: any, rows: any[]) {
  for (const ball of rows.sort((a: any, b: any) => a.seq - b.seq)) {
    if (ball.seq > client.last) {
      send(client, {
        type: "ball",
        ...ball,
        timestamp:
          ball.timestamp instanceof Date
            ? ball.timestamp.toISOString()
            : ball.timestamp,
      });
      client.last = ball.seq;
    }
  }

  client.buffer.sort((a: any, b: any) => a.seq - b.seq);
  for (const ball of client.buffer) {
    if (ball.seq > client.last) {
      send(client, { type: "ball", ...ball });
      client.last = ball.seq;
    }
  }
  client.buffer = [];
  client.replaying = false;
}

export function attachWebSocket(server: Server) {
  const wss = new WebSocketServer({ noServer: true });
  current = wss;

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== "/ws") {
      socket.destroy();
      return;
    }

    const matchId = url.searchParams.get("matchId");
    const since = Number(url.searchParams.get("since") ?? 0);
    if (!matchId || !Number.isSafeInteger(since) || since < 0) {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      const client: Client = {
        ws,
        matchId,
        last: since,
        buffer: [],
        replaying: true,
        alive: true,
      };
      const room = rooms.get(matchId) ?? new Set<Client>();
      room.add(client);
      rooms.set(matchId, room);

      void Ball.find({ matchId, seq: { $gt: since } })
        .sort({ seq: 1 })
        .lean()
        .then(async (rows) => {
          await deliverReplay(client, rows);
          send(client, { type: "sync_complete", seq: client.last });
        })
        .catch(() => ws.close(1011, "replay failed"));

      ws.on("pong", () => {
        client.alive = true;
      });
      ws.on("close", () => {
        room.delete(client);
        if (!room.size) rooms.delete(matchId);
      });
      ws.on("error", () => ws.terminate());
    });
  });

  if (heartbeat) clearInterval(heartbeat);
  heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const client of room) {
        if (!client.alive) {
          client.ws.terminate();
          continue;
        }
        client.alive = false;
        client.ws.ping();
      }
    }
  }, 15_000);

  return wss;
}

export function closeWebSocket() {
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
  current?.close();
  current = null;
  rooms.clear();
}
