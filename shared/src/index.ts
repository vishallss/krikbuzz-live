export type UserRole = "fan" | "admin";
export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}
export interface AuthResponse {
  token: string;
  user: PublicUser;
}
export interface ApiError {
  error: string;
  message: string;
}
export interface MatchSummary {
  id: string;
  status: "upcoming" | "live" | "complete";
  format: "T20" | "ODI" | "Test";
  cycle: number;
  seq: number;
}
export interface BallRecord {
  matchId: string;
  cycle: number;
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  striker: string;
  nonStriker: string;
  bowler: string;
  runsBat: number;
  extras: {
    type: "wide" | "no-ball" | "bye" | "leg-bye" | null;
    runs: number;
  };
  wicket: {
    type: string;
    playerOut: string;
    fielder: string | null;
  } | null;
  commentary: string;
  timestamp: string;
}
export interface InningsScore {
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  currentRunRate: number;
  extras: number;
  batters: Record<string, {
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    out: boolean;
  }>;
  bowlers: Record<string, {
    legalBalls: number;
    maidens: number;
    runs: number;
    wickets: number;
  }>;
  fallOfWickets: Array<{
    score: number;
    player: string;
    over: string;
  }>;
  partnership: {
    runs: number;
    legalBalls: number;
  };
}
export function scoreInnings(balls: BallRecord[]): InningsScore {
  const result: InningsScore = { runs: 0, wickets: 0, legalBalls: 0, overs: "0.0", currentRunRate: 0, extras: 0, batters: {}, bowlers: {}, fallOfWickets: [], partnership: { runs: 0, legalBalls: 0 } };
  let partnershipRuns = 0, partnershipBalls = 0, overRuns = 0, overBowler = "";
  for (const ball of [...balls].sort((a, b) => a.seq - b.seq)) {
    const batter = result.batters[ball.striker] ??= { runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
    const bowler = result.bowlers[ball.bowler] ??= { legalBalls: 0, maidens: 0, runs: 0, wickets: 0 };
    if (overBowler && overBowler !== ball.bowler) {
      if (overRuns === 0)
        result.bowlers[overBowler].maidens++;
      overRuns = 0;
    }
    overBowler = ball.bowler;
    const extra = ball.extras?.runs ?? 0;
    const type = ball.extras?.type ?? null;
    const legal = type !== "wide" && type !== "no-ball";
    const total = ball.runsBat + extra;
    result.runs += total;
    result.extras += extra;
    batter.runs += ball.runsBat;
    if (type !== "wide")
      batter.balls++;
    if (ball.runsBat === 4)
      batter.fours++;
    if (ball.runsBat === 6)
      batter.sixes++;
    bowler.runs += total;
    overRuns += total;
    partnershipRuns += total;
    if (legal) {
      result.legalBalls++;
      bowler.legalBalls++;
      partnershipBalls++;
    }
    if (ball.wicket) {
      result.wickets++;
      batter.out = true;
      if (!["run out", "retired hurt", "obstructing the field"].includes(ball.wicket.type.toLowerCase()))
        bowler.wickets++;
      result.fallOfWickets.push({ score: result.runs, player: ball.wicket.playerOut, over: `${Math.floor(result.legalBalls / 6)}.${result.legalBalls % 6}` });
      partnershipRuns = 0;
      partnershipBalls = 0;
    }
    if (legal && result.legalBalls % 6 === 0) {
      if (overRuns === 0)
        bowler.maidens++;
      overRuns = 0;
    }
  }
  result.partnership = { runs: partnershipRuns, legalBalls: partnershipBalls };
  result.overs = `${Math.floor(result.legalBalls / 6)}.${result.legalBalls % 6}`;
  result.currentRunRate = result.legalBalls ? Number((result.runs * 6 / result.legalBalls).toFixed(2)) : 0;
  return result;
}

