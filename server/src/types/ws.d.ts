declare module "ws" {
  import type { Duplex } from "node:stream";
  import type { IncomingMessage } from "node:http";
  import { EventEmitter } from "node:events";
  export class WebSocket extends EventEmitter {
    static OPEN: number;
    readyState: number;
    send(data: string): void;
    ping(): void;
    close(code?: number, reason?: string): void;
    terminate(): void;
  }
  export class WebSocketServer extends EventEmitter {
    constructor(options: {
      noServer: true;
    });
    handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer, callback: (socket: WebSocket) => void): void;
    close(callback?: () => void): void;
  }
}

