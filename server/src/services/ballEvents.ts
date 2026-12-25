import { Ball } from "../models/Ball.js";
import { Commentary } from "../models/Commentary.js";
import { Match } from "../models/Match.js";
import { generateCommentary, lockAndScorePreviousOver, scoreCompletedOver } from "../services/matchFeatures.js";
import type { BallRecord } from "@krikbuzz/shared";
import { notifyMatch } from "./webPush.js";
import { generateProviderText } from "./askProvider.js";
import { publishMessage } from "../realtime.js";
export async function onCommittedBall(ball: BallRecord) {
  void generateCommentary(ball); void lockAndScorePreviousOver(ball.matchId, ball); void scoreCompletedOver(ball); if (ball.wicket)
    void notifyMatch(ball.matchId, {
      title: "Wicket · Krikbuzz Live",
      body: `${ball.wicket.playerOut} is out. ${ball.bowler} gets the wicket.`,
      matchId: ball.matchId,
      url: `/match/${ball.matchId}`,
      tag: `wicket-${ball.matchId}`,
    });
}
export async function selectInningsHighlights(candidates: string[], fetcher: typeof fetch = fetch) {
  const prompt = `Choose the three most useful factual highlights from this innings. Return only three distinct comma-separated indexes. Do not write or alter any facts. Options: ${candidates.map((line, index) => `${index}: ${line}`).join(" | ")}`; const output = await generateProviderText(prompt, fetcher, { maxTokens: 12, timeoutMs: 1200, retries: 0 }); const indexes = output?.match(/\d+/g)?.map(Number); if (!indexes || indexes.length !== 3 || new Set(indexes).size !== 3 || indexes.some(index => index < 0 || index >= candidates.length))
    return null; return indexes.map(index => candidates[index]);
}
export async function persistInningsSummary(matchId: string, cycle: number, innings: number) {
  const summary = await inningsSummary(matchId, cycle, innings); if (!summary)
    return null; await Match.updateOne({ matchId }, { $set: { "inningsScores.$[entry].summary": summary.highlights } }, { arrayFilters: [{ "entry.cycle": cycle, "entry.innings": innings }] }); publishMessage(matchId, { type: "innings_summary", cycle, innings, summary }); return summary;
}
export async function inningsSummary(matchId: string, cycle: number, innings: number) {
  const match = await Match.findOne({ matchId }).lean(); const stored = match?.inningsScores?.find((x: any) => x.cycle === cycle && x.innings === innings); const rows = await Ball.find({ matchId, cycle, innings }).sort({ seq: 1 }).lean(); if (!rows.length && !stored)
    return null; const score = rows.length ? (await import("@krikbuzz/shared")).scoreInnings(rows.map(b => ({ ...b, timestamp: b.timestamp.toISOString() })) as BallRecord[]) : stored!; const overs = `${Math.floor((score.legalBalls ?? 0) / 6)}.${(score.legalBalls ?? 0) % 6}`; const topBatter = Object.entries((score as any).batters ?? {}).sort((a: any, b: any) => b[1].runs - a[1].runs)[0]; const topBowler = Object.entries((score as any).bowlers ?? {}).sort((a: any, b: any) => b[1].wickets - a[1].wickets)[0]; const fours = Object.values((score as any).batters ?? {}).reduce((sum: any, batter: any) => sum + batter.fours, 0); const sixes = Object.values((score as any).batters ?? {}).reduce((sum: any, batter: any) => sum + batter.sixes, 0); const candidates = [`${score.runs} runs were scored in the innings.`, `${score.wickets} wickets fell in ${overs} overs.`, `${fours} fours and ${sixes} sixes were scored.`, ...(topBatter ? [`${topBatter[0]} top-scored with ${(topBatter[1] as any).runs} runs.`] : []), ...(topBowler ? [`${topBowler[0]} took ${(topBowler[1] as any).wickets} wickets.`] : [])]; const highlights = await selectInningsHighlights(candidates) ?? candidates.slice(0, 3); return { runs: score.runs, wickets: score.wickets, overs, highlights };
}

