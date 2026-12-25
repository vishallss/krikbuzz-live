import { WebSocket } from "ws";
const base = process.argv[2];
if (!base)
  throw Error("Usage: node server/scripts/ws-load.mjs ws://host/ws?matchId=demo&since=latest");
const target = new URL(base);
const matchId = target.searchParams.get("matchId");
if (target.searchParams.get("since") === "latest") {
  const httpUrl = new URL(target.href);
  httpUrl.pathname = "/api/matches";
  httpUrl.protocol = target.protocol === "wss:" ? "https:" : "http:";
  const response = await fetch(httpUrl);
  if (!response.ok)
    throw Error(`Could not read current match sequence: ${response.status}`);
  const matches = await response.json();
  const match = matches.find(row => row.id === matchId);
  if (!match)
    throw Error(`Match ${matchId} was not found`);
  target.searchParams.set("since", String(match.seq ?? 0));
}
const clients = Array.from({ length: 50 }, () => new WebSocket(target));
const sequences = Array.from({ length: 50 }, () => []);
const arrivals = Array.from({ length: 50 }, () => new Map());
await Promise.all(clients.map((ws, i) => new Promise((resolve, reject) => {
  ws.on("open", resolve); ws.on("error", reject); ws.on("message", raw => {
    const message = JSON.parse(raw.toString()); if (message.type === "ball") {
      sequences[i].push(message.seq);
      arrivals[i].set(message.seq, Date.now());
    }
  });
})));
await new Promise(resolve => setTimeout(resolve, 20000));
clients.forEach(client => client.close());
const first = sequences[0], same = sequences.every(rows => JSON.stringify(rows) === JSON.stringify(first));
const noGaps = sequences.every(rows => rows.every((seq, index) => index === 0 || seq === rows[index - 1] + 1));
const common = first.filter(seq => arrivals.every(row => row.has(seq)));
const spreads = common.map(seq => Math.max(...arrivals.map(row => row.get(seq))) - Math.min(...arrivals.map(row => row.get(seq))));
const maxFanoutMs = spreads.length ? Math.max(...spreads) : null;
const delivered = first.length;
console.log(JSON.stringify({ clients: 50, ballsPerClient: sequences.map(rows => rows.length), sameSequence: same, noGaps, commonLiveBalls: common.length, maxFanoutMs, withinOneSecond: maxFanoutMs !== null && maxFanoutMs < 1000, first: first[0] ?? null, last: first.at(-1) ?? null }));
if (!same || !noGaps || !delivered || maxFanoutMs === null || maxFanoutMs >= 1000)
  process.exitCode = 1;

