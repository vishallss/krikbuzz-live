import {WebSocket} from "ws";
const base=process.argv[2];if(!base)throw Error("Usage: node server/scripts/ws-load.mjs ws://host/ws?matchId=demo&since=0");
const clients=Array.from({length:50},()=>new WebSocket(base));const sequences=Array.from({length:50},()=>[]);
await Promise.all(clients.map((ws,i)=>new Promise((resolve,reject)=>{ws.on("open",resolve);ws.on("error",reject);ws.on("message",raw=>{const m=JSON.parse(raw.toString());if(m.type==="ball")sequences[i].push(m.seq)})})));
await new Promise(r=>setTimeout(r,15000));clients.forEach(c=>c.close());
const first=sequences[0];const same=sequences.every(s=>JSON.stringify(s)===JSON.stringify(first));const noGaps=first.every((n,i)=>i===0||n===first[i-1]+1);const delivered=first.length;
console.log(JSON.stringify({clients:50,ballsPerClient:sequences.map(s=>s.length),sameSequence:same,noGaps,first:first[0]??null,last:first.at(-1)??null}));if(!same||!noGaps||!delivered)process.exitCode=1;
