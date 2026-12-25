import type { Server } from "node:http";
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
const rooms = new Map<string, Set<Client>>();
let current: WebSocketServer | null = null;
let heartbeat: NodeJS.Timeout | null = null;
function send(c: Client, p: any) {
  if (c.ws.readyState === WebSocket.OPEN)
    c.ws.send(JSON.stringify(p));
}
export function publishBall(matchId: string, ball: any) {
  for (const c of rooms.get(matchId) ?? []) {
    if (c.replaying)
      c.buffer.push(ball);
    else if (ball.seq > c.last) {
      send(c, { type: "ball", ...ball });
      c.last = ball.seq;
    }
  }
}
export function publishMessage(matchId: string, message: any) {
  for (const c of rooms.get(matchId) ?? [])
    send(c, message);
}
export async function deliverReplay(c: any, rows: any[]) {
  for (const b of rows.sort((a: any, b: any) => a.seq - b.seq))
    if (b.seq > c.last) {
      send(c, { type: "ball", ...b, timestamp: b.timestamp instanceof Date ? b.timestamp.toISOString() : b.timestamp });
      c.last = b.seq;
    } c.buffer.sort((a: any, b: any) => a.seq - b.seq); for (const b of c.buffer)
    if (b.seq > c.last) {
      send(c, { type: "ball", ...b });
      c.last = b.seq;
    } c.buffer = []; c.replaying = false;
}
export function attachWebSocket(server: Server) {
  const wss = new WebSocketServer({ noServer: true }); current = wss; server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url ?? "/", "http://localhost"); if (url.pathname !== "/ws") {
      socket.destroy();
      return;
    } const matchId = url.searchParams.get("matchId"), since = Number(url.searchParams.get("since") ?? 0); if (!matchId || !Number.isSafeInteger(since) || since < 0) {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
      socket.destroy();
      return;
    } wss.handleUpgrade(request, socket, head, ws => {
      const client: Client = { ws, matchId, last: since, buffer: [], replaying: true, alive: true }; const room = rooms.get(matchId) ?? new Set<Client>(); room.add(client); rooms.set(matchId, room); void Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean().then(rows => deliverReplay(client, rows)).catch(() => ws.close(1011, "replay failed")); ws.on("pong", () => { client.alive = true; }); ws.on("close", () => {
        room.delete(client); if (!room.size)
          rooms.delete(matchId);
      }); ws.on("error", () => ws.terminate());
    });
  }); if (heartbeat)
    clearInterval(heartbeat); heartbeat = setInterval(() => {
      for (const room of rooms.values())
        for (const c of room) {
          if (!c.alive) {
            c.ws.terminate();
            continue;
          }
          c.alive = false;
          c.ws.ping();
        }
    }, 15000); return wss;
}
export function closeWebSocket() {
  if (heartbeat)
    clearInterval(heartbeat); heartbeat = null; current?.close(); current = null; rooms.clear();
}

