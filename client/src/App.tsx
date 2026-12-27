import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import type { BallRecord } from "@krikbuzz/shared";
import TeamFlag from "./TeamFlag";
const API =
  (
    globalThis as typeof globalThis & {
      __KRiKBUZZ_API_URL__?: string;
    }
  ).__KRiKBUZZ_API_URL__ || "";
const matchTabs = ["Live", "Commentary", "Scorecard", "Stats", "Predict", "Chat", "Ask"] as const;

const tabIcons: Record<(typeof matchTabs)[number], string> = {
  Live: "M2 12h4l3-8 5 16 3-8h5",
  Commentary: "M4 4h16v13H9l-5 4z M8 8h8 M8 12h6",
  Scorecard: "M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4",
  Stats: "M4 20h16 M7 16v-5 M12 16V5 M17 16V8",
  Predict: "M12 3v3 M12 18v3 M3 12h3 M18 12h3 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z",
  Chat: "M4 5h16v12H9l-5 4z M8 10h8 M8 13h5",
  Ask: "M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z",
};

function MatchTabIcon({ name }: { name: (typeof matchTabs)[number] }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={tabIcons[name]} />
    </svg>
  );
}

function ThemeToggle() {
  return (
    <button
      className="theme"
      onClick={() => {
        const light = !document.documentElement.classList.contains("light");
        document.documentElement.classList.toggle("light", light);
        localStorage.setItem("krikbuzz_theme", light ? "light" : "dark");
      }}
      aria-label="Toggle light and dark theme"
    >
      ◐ Theme
    </button>
  );
}
type Connection = "Live" | "Reconnecting" | "Offline";
function ProfileMenu() {
  const user = JSON.parse(localStorage.getItem("krikbuzz_user") || "null");
  return user ? (
    <div className="profile-menu">
      <Link
        className="profile-link"
        to="/profile"
        aria-label={`Profile for ${user.name}`}
      >
        <span className="profile-avatar">
          {String(user.name || "F")
            .slice(0, 1)
            .toUpperCase()}
        </span>
        <span>{user.name}</span>
      </Link>
      <button
        className="text-button"
        onClick={() => {
          localStorage.removeItem("krikbuzz_token");
          localStorage.removeItem("krikbuzz_user");
          location.reload();
        }}
      >
        Sign out
      </button>
    </div>
  ) : (
    <Link to="/login">Sign in</Link>
  );
}
function MatchTileDetails({ match }: { match: any }) {
  const legalBalls = match.score?.legalBalls ?? 0;
  const runs = match.score?.runs ?? 0;
  const wickets = match.score?.wickets ?? 0;
  const maxBalls = match.format === "ODI" ? 300 : match.format === "T20" ? 120 : null;
  const battingTeam = match.teams?.[(match.innings ?? 1) - 1]?.name;
  const firstInnings = match.inningsScores?.find(
    (row: any) => row.cycle === match.cycle && row.innings === 1,
  );
  const target = match.innings === 2 && firstInnings ? firstInnings.runs + 1 : null;
  const rate = legalBalls ? (runs * 6 / legalBalls).toFixed(2) : "—";
  return (
    <div className="tile-details">
      <div className="tile-facts">
        <div><small>Innings</small><strong>{match.innings ?? 1}</strong></div>
        <div><small>Batting</small><strong>{battingTeam ?? "—"}</strong></div>
        <div><small>Run rate</small><strong>{rate}</strong></div>
        <div><small>Wickets left</small><strong>{Math.max(0, 10 - wickets)}</strong></div>
      </div>
      {maxBalls && (
        <div className="tile-progress">
          <div>
            <span>Innings progress</span>
            <strong>{Math.floor(legalBalls / 6)}.{legalBalls % 6} / {maxBalls / 6} overs</strong>
          </div>
          <progress aria-label="Innings overs completed" max={maxBalls} value={Math.min(legalBalls, maxBalls)} />
        </div>
      )}
      {target !== null && match.status !== "complete" && (
        <p className="tile-chase">Target {target} · {Math.max(0, target - runs)} runs needed</p>
      )}
    </div>
  );
}
function Home() {
  const [matches, setMatches] = useState<any[]>([]);
  useEffect(() => {
    let active = true;
    const refresh = () =>
      fetch(`${API}/api/matches`)
        .then((r) => r.json())
        .then((rows) => {
          if (active) setMatches(rows);
        })
        .catch(() => {});
    void refresh();
    const timer = window.setInterval(refresh, 2500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);
  return (
    <main className="home">
      <nav>
        <Link className="brand" to="/">
          K<span>•</span> KrikBuzz
        </Link>
        <div>
          <ThemeToggle />
          <ProfileMenu />
        </div>
      </nav>
      <header className="hero">
        <p className="eyebrow">CRICKET, IN REAL TIME</p>
        <h1>
          Every ball.
          <br />
          <em>Every moment.</em>
        </h1>
        <p className="intro">
          Follow the score, make your call, and join the conversation.
        </p>
      </header>
      <section className="matches-section" aria-labelledby="matches-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">FOLLOW THE ACTION</p>
            <h2 className="section-title" id="matches-title">
              Match centre
            </h2>
          </div>
          {matches.length > 0 && (
            <span className="match-count">
              {matches.length} {matches.length === 1 ? "match" : "matches"}
            </span>
          )}
        </div>
        {matches.length ? (
          matches.map((m) => (
            <Link
              key={m.id}
              className="match-tile"
              to={
                localStorage.getItem("krikbuzz_token")
                  ? `/match/${m.id}`
                  : "/login"
              }
              state={{ from: `/match/${m.id}` }}
            >
              <div className="match-tile-header">
                <span
                  className={
                    m.status === "complete"
                      ? "match-badge complete"
                      : "match-badge"
                  }
                >
                  <i className="live-dot" />{" "}
                  {m.status === "complete" ? "Complete" : "Live"}
                </span>
                <span className="match-format">
                  {m.status === "complete"
                    ? "MATCH RESULT"
                    : "DEMO SIMULATION"}{" "}
                  · {m.format ?? "T20"}
                </span>
              </div>
              <div className="match-teams">
                {[0, 1].map((index) => (
                  <div className="match-team" key={index}>
                    <TeamFlag
                      code={
                        m.teams?.[index]?.shortName ?? (index ? "AUS" : "IND")
                      }
                    />
                    <span>
                      <strong>{m.teams?.[index]?.shortName ?? "Team"}</strong>
                      {m.teams?.[index]?.name && (
                        <small>{m.teams[index].name}</small>
                      )}
                    </span>
                    {index === 0 && <span className="match-versus">vs</span>}
                  </div>
                ))}
              </div>
              <MatchTileDetails match={m} />
              <div className="match-tile-footer">
                <div className="match-tile-score">
                  <strong>
                    {m.score?.runs ?? 0}/{m.score?.wickets ?? 0}
                  </strong>
                  <span>
                    {Math.floor((m.score?.legalBalls ?? 0) / 6)}.
                    {(m.score?.legalBalls ?? 0) % 6} overs
                  </span>
                </div>
                <span className="match-open">
                  {m.status === "complete" ? "View scorecard" : "Follow match"}{" "}
                  <span aria-hidden="true">→</span>
                </span>
              </div>
              {m.result?.summary && (
                <span className="tile-result">
                  {m.status === "complete" ? "Result" : "Last cycle"} ·{" "}
                  {m.result.summary}
                </span>
              )}
            </Link>
          ))
        ) : (
          <div className="empty">
            <span className="empty-ball" aria-hidden="true">
              ●
            </span>
            <strong>Match list is loading or the API is offline.</strong>
            <span>Please check back shortly for match updates.</span>
          </div>
        )}
      </section>
      <footer>
        KRiKBUZZ LIVE <span>Built for the love of the game.</span>
      </footer>
    </main>
  );
}
function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirmPassword, setConfirmPassword] = useState(""),
    [name, setName] = useState(""),
    [signup, setSignup] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (signup && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`${API}/api/auth/${signup ? "signup" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          signup ? { email, password, name } : { email, password },
        ),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.message || "Sign in failed");
      localStorage.setItem("krikbuzz_token", d.token);
      localStorage.setItem("krikbuzz_user", JSON.stringify(d.user));
      navigate((location.state as any)?.from || "/match/demo", { replace: true });
    } catch (x) {
      setError(x instanceof Error ? x.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <header className="auth-nav">
        <Link to="/">← Home</Link>
        <ThemeToggle />
      </header>
      <h1>{signup ? "Create account" : "Welcome back"}</h1>
      <form onSubmit={submit}>
        {signup && (
          <>
            <label htmlFor="auth-name">Name</label>
            <input
              id="auth-name"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </>
        )}
        <label htmlFor="auth-email">Email</label>
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="auth-password">Password</label>
        <input
          id="auth-password"
          type="password"
          autoComplete={signup ? "new-password" : "current-password"}
          required
          minLength={signup ? 8 : 1}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {signup && (
          <>
            <label htmlFor="auth-confirm-password">Confirm password</label>
            <input
              id="auth-confirm-password"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
        </button>
      </form>
      <button className="text-button" onClick={() => {
        setSignup(!signup);
        setConfirmPassword("");
        setError("");
      }}>
        {signup ? "Already registered? Sign in" : "New here? Create an account"}
      </button>
    </main>
  );
}
function appendChat(messages: any[], message: any) {
  const id = String(message.id ?? message._id ?? "");
  if (id && messages.some((item) => String(item.id ?? item._id ?? "") === id)) {
    return messages;
  }
  return [...messages, message];
}
function MatchCentre() {
  const { id = "demo" } = useParams();
  const [balls, setBalls] = useState<BallRecord[]>([]),
    [liveBalls, setLiveBalls] = useState<BallRecord[]>([]),
    [status, setStatus] = useState<Connection>("Reconnecting"),
    [tab, setTab] = useState("Live"),
    [messages, setMessages] = useState<any[]>([]),
    [text, setText] = useState(""),
    [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState(""),
    [bucket, setBucket] = useState("0-5"),
    [predictionState, setPredictionState] = useState<any>(null),
    [predictionNotice, setPredictionNotice] = useState(""),
    [error, setError] = useState(""),
    [pushState, setPushState] = useState(""),
    [pushEnabled, setPushEnabled] = useState(false),
    [summary, setSummary] = useState<any>(null),
    [matchInfo, setMatchInfo] = useState<any>(null),
    [loading, setLoading] = useState(true);
  const [eventPopup, setEventPopup] = useState<{ seq: number; kind: "four" | "six" | "wicket"; player: string } | null>(null);
  useEffect(() => {
    if (!eventPopup) return;
    const timer = window.setTimeout(() => setEventPopup(null), 1800);
    return () => window.clearTimeout(timer);
  }, [eventPopup]);
  const [pushTesting, setPushTesting] = useState(false);
  const lastSeq = useRef(0);
  const pendingCommentary = useRef(new Map<number, string>());
  const knownBallSeq = useRef(new Set<number>());
  const token = localStorage.getItem("krikbuzz_token");
  const chatUserId = JSON.parse(localStorage.getItem("krikbuzz_user") || "null")?.id;
  const chatListRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tab === "Chat" && chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
    }
  }, [tab, messages]);
  useEffect(() => {
    let active = true;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.ready
        .then((registration) => registration.pushManager.getSubscription())
        .then((subscription) => {
          if (active) setPushEnabled(Boolean(subscription));
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let closed = false,
      socket: WebSocket | undefined,
      timer: number | undefined,
      attempt = 0,
      synced = false;
    const connect = () => {
      if (closed) return;
      synced = false;
      setStatus(attempt ? "Reconnecting" : "Offline");
      const proto = location.protocol === "https:" ? "wss" : "ws";
      socket = new WebSocket(
        `${proto}://${location.host}/ws?matchId=${id}&since=${lastSeq.current}`,
      );
      socket.onopen = () => {
        attempt = 0;
        setStatus("Live");
      };
      socket.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === "ball") {
          if (msg.seq <= lastSeq.current) return;
          lastSeq.current = msg.seq;
          knownBallSeq.current.add(msg.seq);
          const commentary = pendingCommentary.current.get(msg.seq);
          pendingCommentary.current.delete(msg.seq);
          const ball = commentary ? { ...msg, commentary } : msg;
          if (synced) {
            const kind = ball.wicket ? "wicket" : ball.runsBat === 6 ? "six" : ball.runsBat === 4 ? "four" : null;
            if (kind) setEventPopup({ seq: ball.seq, kind, player: ball.striker });
          }
          setBalls((prev) =>
            prev.some((item) => item.seq === ball.seq)
              ? prev
              : [...prev, ball].sort((a, b) => a.seq - b.seq),
          );
          setLiveBalls((prev) =>
            prev.some((item) => item.seq === ball.seq)
              ? prev
              : [...prev, ball].sort((a, b) => a.seq - b.seq),
          );
        } else if (msg.type === "sync_complete") {
          synced = true;
        } else if (msg.type === "match_result")
          setMatchInfo((prev: any) => ({
            ...prev,
            status: msg.status,
            result: msg.result,
            results: msg.results,
            inningsScores: msg.inningsScores,
          }));
        else if (msg.type === "match_cycle")
          setMatchInfo((prev: any) => ({ ...prev, ...msg.match }));
        else if (msg.type === "innings_summary")
          setMatchInfo((prev: any) => ({
            ...prev,
            inningsScores: (prev?.inningsScores ?? []).map((row: any) =>
              row.cycle === msg.cycle && row.innings === msg.innings
                ? { ...row, summary: msg.summary.highlights }
                : row,
            ),
          }));
        else if (msg.type === "chat") setMessages((prev) => appendChat(prev, msg));
        else if (msg.type === "commentary") {
          if (!knownBallSeq.current.has(msg.seq))
            pendingCommentary.current.set(msg.seq, msg.text);
          setBalls((prev) =>
            prev.map((ball) =>
              ball.seq === msg.seq ? { ...ball, commentary: msg.text } : ball,
            ),
          );
          setLiveBalls((prev) =>
            prev.map((ball) =>
              ball.seq === msg.seq ? { ...ball, commentary: msg.text } : ball,
            ),
          );
        }
      };
      socket.onclose = () => {
        if (!closed) {
          setStatus("Reconnecting");
          attempt++;
          timer = window.setTimeout(
            connect,
            Math.min(30000, 500 * 2 ** Math.min(attempt, 6)) *
              (0.75 + Math.random() * 0.5),
          );
        }
      };
      socket.onerror = () => socket?.close();
    };
    fetch(`${API}/api/matches/${id}/balls?since=0`)
      .then((r) => r.json())
      .then((d) => {
        const next = d.balls ?? [];
        for (const ball of next) knownBallSeq.current.add(ball.seq);
        lastSeq.current = Math.max(
          lastSeq.current,
          next[next.length - 1]?.seq ?? 0,
        );
        setBalls((prev) => {
          const merged = new Map<number, BallRecord>();
          for (const ball of [...next, ...prev]) {
            const commentary = pendingCommentary.current.get(ball.seq);
            if (commentary) pendingCommentary.current.delete(ball.seq);
            merged.set(ball.seq, commentary ? { ...ball, commentary } : ball);
          }
          return [...merged.values()].sort((a, b) => a.seq - b.seq);
        });
      })
      .catch(() =>
        setError("Could not load scorecard. Check your connection and retry."),
      )
      .finally(() => {
        setLoading(false);
        connect();
      });
    fetch(`${API}/api/matches`)
      .then((r) => r.json())
      .then((rows) => setMatchInfo(rows.find((m: any) => m.id === id)))
      .catch(() => {});
    fetch(`${API}/api/matches/${id}/chat`)
      .then((r) => r.json())
      .then((d) => setMessages((d.messages ?? []).map((message: any) => ({ ...message, type: "chat", id: message.id ?? message._id }))))
      .catch(() => {});
    return () => {
      closed = true;
      clearTimeout(timer);
      socket?.close();
    };
  }, [id]);
  const [commentaryFilter, setCommentaryFilter] = useState("All");
  const latest = balls[balls.length - 1];
  const cycle = Math.max(latest?.cycle ?? 1, matchInfo?.cycle ?? 1);
  const innings =
    latest?.cycle === cycle ? latest.innings : (matchInfo?.innings ?? 1);
  useEffect(() => {
    let active = true;
    fetch(`${API}/api/matches`)
      .then((r) => r.json())
      .then((rows) => {
        if (active) setMatchInfo(rows.find((m: any) => m.id === id));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id, cycle, innings]);
  const savedSummary = matchInfo?.inningsScores?.find(
    (row: any) =>
      row.cycle === cycle && row.innings === innings && row.summary?.length,
  );
  const current = balls.filter(
    (b) => b.cycle === cycle && b.innings === innings,
  );
  const latestBall = current[current.length - 1];
  const liveOverNumber = current[current.length - 1]?.over;
  const overBalls =
    liveOverNumber === undefined
      ? []
      : current.filter((b) => b.over === liveOverNumber);
  const overSlots = Array.from(
    overBalls
      .reduce((groups, b) => {
        const slot = groups.get(b.ballInOver) ?? [];
        slot.push(b);
        groups.set(b.ballInOver, slot);
        return groups;
      }, new Map<number, BallRecord[]>())
      .entries(),
  ).sort(([a], [b]) => a - b);
  const score = useMemo(() => {
    const runs = current.reduce((n, b) => n + b.runsBat + b.extras.runs, 0),
      wickets = current.filter((b) => b.wicket).length,
      legal = current.filter(
        (b) => b.extras.type !== "wide" && b.extras.type !== "no-ball",
      ).length;
    return {
      runs,
      wickets,
      legal,
      overs: `${Math.floor(legal / 6)}.${legal % 6}`,
      rr: legal ? ((runs * 6) / legal).toFixed(2) : "0.00",
    };
  }, [current]);
  const firstInnings = useMemo(() => {
    const saved = matchInfo?.inningsScores?.find(
      (row: any) => row.cycle === cycle && row.innings === 1,
    );
    if (saved) return saved;
    const rows = balls.filter((b) => b.cycle === cycle && b.innings === 1);
    if (!rows.length) return null;
    const runs = rows.reduce((n, b) => n + b.runsBat + b.extras.runs, 0);
    return {
      runs,
      wickets: rows.filter((b) => b.wicket).length,
      legalBalls: rows.filter(
        (b) => b.extras.type !== "wide" && b.extras.type !== "no-ball",
      ).length,
    };
  }, [matchInfo, balls, cycle]);
  const chase =
    innings === 2 && firstInnings
      ? {
          target: firstInnings.runs + 1,
          needed: Math.max(0, firstInnings.runs + 1 - score.runs),
          ballsLeft: Math.max(0, 120 - score.legal),
        }
      : null;
  const requiredRate = chase
    ? chase.ballsLeft
      ? ((chase.needed * 6) / chase.ballsLeft).toFixed(2)
      : chase.needed
        ? "—"
        : "0.00"
    : null;
  const batterTotals = useMemo(
    () =>
      current.reduce((out: any, b) => {
        const row = (out[b.striker] ??= {
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
        });
        row.runs += b.runsBat;
        if (b.extras.type !== "wide") row.balls++;
        if (b.runsBat === 4) row.fours++;
        if (b.runsBat === 6) row.sixes++;
        out[b.striker] = row;
        return out;
      }, {}),
    [current],
  );
  const bowlerTotals = useMemo(
    () =>
      current.reduce((out: any, b) => {
        const row = (out[b.bowler] ??= { runs: 0, legal: 0, wickets: 0 });
        row.runs += b.runsBat + b.extras.runs;
        if (b.extras.type !== "wide" && b.extras.type !== "no-ball")
          row.legal++;
        if (
          b.wicket &&
          !["run out", "retired hurt", "obstructing the field"].includes(
            b.wicket.type.toLowerCase(),
          )
        )
          row.wickets++;
        out[b.bowler] = row;
        return out;
      }, {}),
    [current],
  );
  const currentOver = Math.floor(score.legal / 6);
  const currentOverStarted = current.some((b) => b.over === currentOver);
  const predictionOver = currentOver + (currentOverStarted ? 1 : 0);
  const predictionLocked =
    matchInfo?.status === "complete" ||
    current.some((b) => b.over === predictionOver);
  async function savePrediction() {
    setPredictionNotice("");
    if (!token) {
      setPredictionNotice("Sign in to save your prediction.");
      return;
    }
    if (predictionLocked) {
      setPredictionNotice("This over has started, so predictions are closed.");
      return;
    }
    const d = await post("predictions", {
      innings,
      over: predictionOver,
      bucket,
    });
    if (d?.prediction) {
      setPredictionState(d.prediction);
      setPredictionNotice(
        `Pick locked: ${bucket} runs in over ${predictionOver + 1}.`,
      );
    }
  }
  async function enablePush() {
    if (!token) {
      setPushState("Sign in to enable match alerts.");
      return;
    }
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setPushState("Push notifications are not supported here.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState("Notification permission was not granted.");
        return;
      }
      const config = await fetch(`${API}/api/push/config`).then((r) =>
        r.json(),
      );
      if (!config.enabled || !config.publicKey) {
        setPushState("Push delivery is not configured on the server.");
        return;
      }
      const key = Uint8Array.from(
        atob(config.publicKey.replace(/-/g, "+").replace(/_/g, "/")),
        (c) => c.charCodeAt(0),
      );
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (sub) {
        const subscribedKey = sub.options.applicationServerKey;
        const currentKey = subscribedKey && new Uint8Array(subscribedKey);
        const keyMatches =
          currentKey?.byteLength === key.byteLength &&
          key.every((byte, index) => byte === currentKey[index]);
        if (!keyMatches) {
          const removed = await fetch(`${API}/api/push/${id}/subscribe`, {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          if (!removed.ok) throw Error("Could not refresh the push subscription");
          await sub.unsubscribe();
          sub = null;
        }
      }
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        });
      }
      const result = await fetch(`${API}/api/push/${id}/subscribe`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!result.ok) throw Error("Could not save push subscription");
      setPushEnabled(true);
      setPushState("Wicket alerts enabled.");
    } catch (e) {
      setPushState(
        e instanceof Error ? e.message : "Could not enable notifications.",
      );
    }
  }
  async function disablePush() {
    if (!token) {
      setPushState("Sign in to manage match alerts.");
      return;
    }
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch(`${API}/api/push/${id}/subscribe`, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        if (!response.ok) throw Error("Could not disable wicket alerts");
        await subscription.unsubscribe();
      }
      setPushEnabled(false);
      setPushState("Wicket alerts disabled.");
    } catch (e) {
      setPushState(
        e instanceof Error ? e.message : "Could not disable wicket alerts.",
      );
    }
  }
  async function sendTestPush() {
    if (!token) {
      setPushState("Sign in to test wicket alerts.");
      return;
    }
    setPushTesting(true);
    setPushState("Sending test notification...");
    try {
      const response = await fetch(`${API}/api/push/${id}/test`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error("The test alert API is unavailable. Please try again after the server updates.");
      }
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || "Could not send a test notification");
      setPushState(
        "Push service accepted the test. Check this device’s notification center.",
      );
    } catch (e) {
      setPushState(
        e instanceof Error ? e.message : "Could not send a test notification.",
      );
    } finally {
      setPushTesting(false);
    }
  }
  async function post(path: string, body: any) {
    setError("");
    try {
      const r = await fetch(`${API}/api/matches/${id}/${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.message);
      return d;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    }
  }
  async function chat(e: FormEvent) {
    e.preventDefault();
    const d = await post("chat", { text });
    if (d?.chat) {
      setMessages((m) => appendChat(m, d.chat));
      setText("");
    }
  }
  async function ask(e: FormEvent) {
    e.preventDefault();
    const d = await post("ask", { question });
    if (d) setAnswer(d.answer);
  }
  const speak = () => {
    const Speech =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!Speech) {
      setError("Voice input is not supported by this browser.");
      return;
    }
    const recog = new Speech();
    recog.onresult = (e: any) => setQuestion(e.results[0][0].transcript);
    recog.start();
  };
  return (
    <main className="centre">
      <nav>
        <Link className="brand" to="/">
          K<span>•</span> KrikBuzz
        </Link>
        <span className={`connection ${status.toLowerCase()}`} role="status">
          ● {status}
        </span>
        <ThemeToggle />
      </nav>
      <section className="scoreboard" aria-live="polite">
        <small>
          <span className="live-dot" /> DEMO SIMULATION ·{" "}
          {matchInfo?.format ?? "T20"} · CYCLE {cycle} · INNINGS {innings}
        </small>
        <h2 className="match-title">
          <TeamFlag code={matchInfo?.teams?.[0]?.shortName ?? "IND"} />
          {matchInfo?.teams?.[0]?.shortName ?? "IND"} <span className="versus">vs</span>{" "}
          <TeamFlag code={matchInfo?.teams?.[1]?.shortName ?? "AUS"} />
          {matchInfo?.teams?.[1]?.shortName ?? "AUS"}
        </h2>
        {matchInfo?.status === "complete" && matchInfo.result && (
          <div className="match-result" role="status">
            <strong>{matchInfo.result.summary}</strong>
            <div>
              {matchInfo.inningsScores
                ?.filter((row: any) => row.cycle === cycle)
                .sort((a: any, b: any) => a.innings - b.innings)
                .map((row: any) => (
                  <span key={`${row.cycle}-${row.innings}`}>
                    {matchInfo.teams?.[row.innings - 1]?.shortName ??
                      `Innings ${row.innings}`}{" "}
                    {row.runs}/{row.wickets} · {Math.floor(row.legalBalls / 6)}.
                    {row.legalBalls % 6} overs
                  </span>
                ))}
            </div>
          </div>
        )}
        {matchInfo?.status === "live" &&
          matchInfo.result &&
          matchInfo.result.cycle < cycle && (
            <p className="last-cycle-result" role="status">
              Last cycle: {matchInfo.result.summary}
            </p>
          )}
        <div className="score-heading">
          <div className="score-line">
            <h1>
              <span className="score-update" key={`${cycle}-${innings}-${score.runs}-${score.wickets}`}>
                {score.runs}/{score.wickets}
              </span>
            </h1>
            <p>
              {score.overs}
              <small> overs</small>
            </p>
          </div>
          {eventPopup && (
            <div className={`event-popup ${eventPopup.kind}`} key={eventPopup.seq} role="status">
              <strong>{eventPopup.kind === "wicket" ? "WICKET!" : eventPopup.kind === "six" ? "SIX!" : "FOUR!"}</strong>
              <span>{eventPopup.kind === "wicket" ? `${eventPopup.player} is out` : `${eventPopup.player} · ${eventPopup.kind === "six" ? "6 runs" : "4 runs"}`}</span>
            </div>
          )}
        </div>
        <p className="score-meta">
          Current run rate <strong>{score.rr}</strong>
          <span>Ball {lastSeq.current}</span>
        </p>
        {chase && (
          <div className="match-situation">
            <strong>
              {chase.needed === 0
                ? `${matchInfo?.teams?.[1]?.shortName ?? "Chasing side"} need 0 runs`
                : `${matchInfo?.teams?.[1]?.shortName ?? "Chasing side"} need ${chase.needed} runs`}{" "}
              in {chase.ballsLeft} balls to win
            </strong>
            <div>
              <span>Target {chase.target}</span>
              <span>CRR {score.rr}</span>
              <span>RRR {requiredRate}</span>
            </div>
          </div>
        )}
        <div className="latest-ball" aria-live="polite">
          <small>
            {liveBalls.some((b) => b.cycle === cycle && b.innings === innings)
              ? "LIVE BALL"
              : "LAST DELIVERY"}
          </small>
          {latestBall ? (
            <>
              <strong>
                {latestBall.over}.{latestBall.ballInOver}
              </strong>
              <span>{latestBall.commentary}</span>
              <b>
                {latestBall.wicket
                  ? "W"
                  : latestBall.runsBat + latestBall.extras.runs || "·"}
              </b>
            </>
          ) : (
            <span>Waiting for the first delivery…</span>
          )}
        </div>
        {latestBall && (
          <div className="match-player-stats">
            <div>
              <small>
                {matchInfo?.teams?.[innings - 1]?.shortName ?? "Batting"}{" "}
                batting
              </small>
              <strong>
                {latestBall.striker}{" "}
                {batterTotals[latestBall.striker]?.runs ?? 0}* (
                {batterTotals[latestBall.striker]?.balls ?? 0})
              </strong>
              <span>
                {latestBall.nonStriker}{" "}
                {batterTotals[latestBall.nonStriker]?.runs ?? 0} (
                {batterTotals[latestBall.nonStriker]?.balls ?? 0})
              </span>
            </div>
            <div>
              <small>
                {matchInfo?.teams?.[innings % 2]?.shortName ?? "Bowling"}{" "}
                bowling
              </small>
              <strong>{latestBall.bowler}</strong>
              <span>
                {Math.floor((bowlerTotals[latestBall.bowler]?.legal ?? 0) / 6)}.
                {(bowlerTotals[latestBall.bowler]?.legal ?? 0) % 6} ·{" "}
                {bowlerTotals[latestBall.bowler]?.runs ?? 0} runs ·{" "}
                {bowlerTotals[latestBall.bowler]?.wickets ?? 0} wkts
              </span>
            </div>
          </div>
        )}
        <div className="over-tracker">
          <small>THIS OVER</small>
          <div className="chips" aria-label="Six legal ball positions in this over">
            {Array.from({ length: 6 }, (_, index) => {
              const events = overSlots.find(([slot]) => slot === index + 1)?.[1] ?? [];
              const legal = events.find(
                (ball) => ball.extras.type !== "wide" && ball.extras.type !== "no-ball",
              );
              const extras = events.filter(
                (ball) => ball.extras.type === "wide" || ball.extras.type === "no-ball",
              );
              const result = legal
                ? legal.wicket
                  ? "W"
                  : legal.runsBat + legal.extras.runs
                : null;
              const extraLabel = extras
                .map((ball) => `${ball.extras.type === "wide" ? "Wd" : "Nb"}+${ball.runsBat + ball.extras.runs}`)
                .join(" · ");
              const resultClass = legal?.wicket
                ? "wicket"
                : legal?.runsBat === 6
                  ? "six"
                  : legal?.runsBat === 4
                    ? "four"
                    : "";
              return (
                <span className="over-slot" key={index}>
                  <b
                    className={`over-circle ${legal ? resultClass : "pending"}`}
                    aria-label={legal ? `Ball ${index + 1}: ${result}` : `Ball ${index + 1}: pending`}
                  >
                    {result}
                  </b>
                  {extraLabel && <small>{extraLabel}</small>}
                </span>
              );
            })}
          </div>
        </div>
        <div className="push-actions">
          <button
            className="push-button push-toggle"
            onClick={pushEnabled ? disablePush : enablePush}
            aria-pressed={pushEnabled}
          >
            {pushEnabled ? "Disable wicket alerts" : "Enable wicket alerts"}
          </button>
          {pushEnabled && (
            <button
              className="push-button push-test"
              onClick={sendTestPush}
              disabled={pushTesting}
            >
              {pushTesting ? "Sending test…" : "Send test alert"}
            </button>
          )}
        </div>
        {pushState && <small role="status">{pushState}</small>}
      </section>
      <div className="tabs" role="tablist" aria-label="Match centre sections">
        {matchTabs.map((t, index) => (
          <button
            type="button"
            role="tab"
            id={`match-tab-${t}`}
            aria-selected={tab === t}
            tabIndex={tab === t ? 0 : -1}
            className={tab === t ? "selected" : ""}
            key={t}
            onClick={() => setTab(t)}
            onKeyDown={(event) => {
              const next =
                event.key === "ArrowRight" ? (index + 1) % matchTabs.length :
                event.key === "ArrowLeft" ? (index + matchTabs.length - 1) % matchTabs.length :
                event.key === "Home" ? 0 :
                event.key === "End" ? matchTabs.length - 1 : -1;
              if (next < 0) return;
              event.preventDefault();
              setTab(matchTabs[next]);
              document.getElementById(`match-tab-${matchTabs[next]}`)?.focus();
            }}
          >
            <MatchTabIcon name={t} />
            <span>{t}</span>
          </button>
        ))}
      </div>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {tab === "Live" && (
        <section className="card">
          <div className="section-head">
            <div>
              <h2>Ball by ball</h2>
              <p className="subtle">
                Each ball appears in the over as it happens · newest first
              </p>
            </div>
            <span className={`connection ${status.toLowerCase()}`}>
              ● {status}
            </span>
          </div>
          {loading && (
            <div className="skeleton" aria-label="Loading deliveries" />
          )}
          {!loading && !balls.length && (
            <p className="empty">Waiting for the first delivery…</p>
          )}
          {current.length > 0 && (
            <div className="live-overview">
              <div>
                <small>Current score</small>
                <strong>{score.runs}/{score.wickets}</strong>
              </div>
              <div>
                <small>Overs</small>
                <strong>{score.overs}</strong>
              </div>
              <div>
                <small>Run rate</small>
                <strong>{score.rr}</strong>
              </div>
            </div>
          )}
          {current.slice(-3).reverse().map((ball, index) => (
            <p className={`delivery${index === 0 ? " delivery-latest" : ""}`} key={ball.seq}>
              <b>{ball.over}.{ball.ballInOver}</b>
              {ball.commentary}
              <span>{ball.wicket ? "W" : ball.runsBat + ball.extras.runs || "·"}</span>
            </p>
          ))}
          <button className="section-link" onClick={() => setTab("Commentary")}>
            View full commentary →
          </button>
        </section>
      )}
      {tab === "Commentary" && (
        <section className="card match-panel commentary-panel">
          <div className="section-head">
            <div>
              <p className="panel-eyebrow">MATCH FEED</p>
              <h2>Commentary</h2>
              <p className="subtle">Every delivery, newest first.</p>
            </div>
            <span className={`connection ${status.toLowerCase()}`}>● {status}</span>
          </div>
          <div className="commentary-filters" role="group" aria-label="Filter commentary">
            {["All", "Wickets", "Boundaries", "Extras"].map((filter) => (
              <button
                key={filter}
                aria-pressed={commentaryFilter === filter}
                onClick={() => setCommentaryFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
          {(() => {
            const entries = current.slice().reverse().filter((ball) => {
              if (commentaryFilter === "Wickets") return !!ball.wicket;
              if (commentaryFilter === "Boundaries") return ball.runsBat === 4 || ball.runsBat === 6;
              if (commentaryFilter === "Extras") return ball.extras.runs > 0;
              return true;
            });
            return entries.length ? (
              <div className="commentary-feed">
                {entries.map((ball) => (
                  <article className="commentary-entry" key={ball.seq}>
                    <span className="commentary-over">{ball.over}.{ball.ballInOver}</span>
                    <div>
                      <strong>{ball.bowler} to {ball.striker}</strong>
                      <p>{ball.commentary}</p>
                    </div>
                    <b className={`commentary-result ${ball.wicket ? "wicket" : ball.runsBat === 6 ? "six" : ball.runsBat === 4 ? "four" : ""}`}>
                      {ball.wicket ? "W" : ball.extras.type === "wide" ? `Wd+${ball.extras.runs}` : ball.extras.type === "no-ball" ? `Nb+${ball.runsBat + ball.extras.runs}` : ball.runsBat + ball.extras.runs || "·"}
                    </b>
                  </article>
                ))}
              </div>
            ) : <p className="empty">{loading ? "Loading commentary…" : "No matching deliveries yet."}</p>;
          })()}
        </section>
      )}
      {tab === "Scorecard" && (
        <section className="card match-panel scorecard-panel">
          <p className="panel-eyebrow">PLAYER NUMBERS</p>
          <h2>Scorecard</h2>
          <p className="subtle">Cycle {cycle} · Innings {innings} · {score.overs} overs</p>
          <div className="scorecard-total">
            <span>Innings total</span>
            <strong>{score.runs}/{score.wickets}</strong>
          </div>
          <h3>Batting</h3>
          <div className="scorecard-table-wrap">
            <table className="scorecard-table">
              <thead>
                <tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>
              </thead>
              <tbody>
                {Object.entries(batterTotals).map(([name, x]: any) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{x.runs}</td><td>{x.balls}</td><td>{x.fours}</td><td>{x.sixes}</td>
                    <td>{x.balls ? ((x.runs * 100) / x.balls).toFixed(1) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>Bowling</h3>
          <div className="scorecard-table-wrap">
            <table className="scorecard-table">
              <thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead>
              <tbody>
                {Object.entries(bowlerTotals).map(([name, x]: any) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{Math.floor(x.legal / 6)}.{x.legal % 6}</td>
                    <td>{x.runs}</td><td>{x.wickets}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {tab === "Stats" && (
        <section className="card match-panel stats-panel">
          <p className="panel-eyebrow">MATCH ANALYSIS</p>
          <h2>Match stats</h2>
          <div className="live-overview">
            <div><small>Runs</small><strong>{score.runs}</strong></div>
            <div><small>Wickets</small><strong>{score.wickets}</strong></div>
            <div><small>Run rate</small><strong>{score.rr}</strong></div>
          </div>
          <p className="subtle">Cycle {cycle} · Innings comparison</p>
          <button
            className="summary-button"
            onClick={async () => {
              try {
                const response = await fetch(
                  `${API}/api/matches/${id}/summary?cycle=${cycle}&innings=${innings}`,
                );
                if (!response.ok)
                  throw Error("Could not create innings highlights");
                const data = await response.json();
                setSummary(data.summary);
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Could not load summary",
                );
              }
            }}
          >
            Innings highlights
          </button>
          {(summary?.highlights || savedSummary?.summary) && (
            <div className="innings-highlights" aria-live="polite">
              <strong>
                {summary?.runs ?? savedSummary?.runs}/
                {summary?.wickets ?? savedSummary?.wickets} ·{" "}
                {summary?.overs ??
                  `${Math.floor(savedSummary?.legalBalls / 6)}.${savedSummary?.legalBalls % 6}`}{" "}
                overs
              </strong>
              {(summary?.highlights ?? savedSummary?.summary).map(
                (line: string, index: number) => (
                  <p key={index}>{line}</p>
                ),
              )}
            </div>
          )}
          {(matchInfo?.inningsScores ?? [])
            .filter((row: any) => row.cycle === cycle)
            .sort((a: any, b: any) => a.innings - b.innings)
            .map((row: any) => (
              <p className="stat-row" key={`${row.cycle}-${row.innings}`}>
                {matchInfo?.teams?.[row.innings - 1]?.shortName ??
                  `Innings ${row.innings}`}
                <span>
                  {row.runs}/{row.wickets} · {Math.floor(row.legalBalls / 6)}.
                  {row.legalBalls % 6} overs
                </span>
              </p>
            ))}
          {!matchInfo?.inningsScores?.some(
            (row: any) => row.cycle === cycle && row.innings === innings,
          ) && (
            <p className="stat-row">
              {matchInfo?.teams?.[innings - 1]?.shortName ?? "Current innings"}
              <span>
                {score.runs}/{score.wickets} · {score.overs} overs
              </span>
            </p>
          )}
          {chase && (
            <div className="match-situation">
              <strong>
                Target {chase.target} · {chase.needed} needed from{" "}
                {chase.ballsLeft}
              </strong>
              <div>
                <span>CRR {score.rr}</span>
                <span>RRR {requiredRate}</span>
              </div>
            </div>
          )}
          <h3>Batting</h3>
          {Object.entries(batterTotals).map(([name, x]: any) => (
            <p className="stat-row" key={`bat-${name}`}>
              {name}
              <span>
                {x.runs} ({x.balls}) · 4s {x.fours} · 6s {x.sixes}
              </span>
            </p>
          ))}
          <h3>Bowling</h3>
          {Object.entries(bowlerTotals).map(([name, x]: any) => (
            <p className="stat-row" key={`bowl-${name}`}>
              {name}
              <span>
                {Math.floor(x.legal / 6)}.{x.legal % 6} overs · {x.runs} runs ·{" "}
                {x.wickets} wickets
              </span>
            </p>
          ))}
        </section>
      )}
      {tab === "Predict" && (
        <section className="card match-panel prediction-card">
          <div className="section-head">
            <div>
              <h2>Predict an upcoming over</h2>
              <p className="subtle">
                Choose the run total for Over {predictionOver + 1}. While an
                over is playing, you can predict the one after it.
              </p>
            </div>
            <span
              className={
                predictionLocked ? "prediction-lock locked" : "prediction-lock"
              }
            >
              {predictionLocked ? "LOCKED" : "OPEN"}
            </span>
          </div>
          <div className="prediction-context">
            <strong>Over {predictionOver + 1}</strong>
            <span>
              Cycle {cycle} · Innings {innings}
            </span>
          </div>
          {predictionLocked ? (
            <p className="prediction-help">
              {matchInfo?.status === "complete"
                ? "Match complete. Predictions reopen when the next cycle starts."
                : "The first ball has been bowled. Your next prediction opens when the following over begins."}
            </p>
          ) : (
            <p className="prediction-help">
              Your pick stays open until the first ball of Over{" "}
              {predictionOver + 1}.
            </p>
          )}
          <div
            className="prediction-options"
            role="group"
            aria-label="Predicted runs in the over"
          >
            {[
              { value: "0-5", title: "0–5", detail: "A quiet over" },
              { value: "6-10", title: "6–10", detail: "A steady over" },
              { value: "11+", title: "11+", detail: "A big over" },
            ].map((option) => (
              <button
                type="button"
                key={option.value}
                aria-pressed={bucket === option.value}
                className={
                  bucket === option.value
                    ? "prediction-choice selected"
                    : "prediction-choice"
                }
                onClick={() => {
                  setBucket(option.value);
                  setPredictionNotice("");
                }}
                disabled={predictionLocked}
              >
                <strong>{option.title}</strong>
                <small>{option.detail}</small>
              </button>
            ))}
          </div>
          {token ? (
            <button
              className="prediction-submit"
              disabled={
                predictionLocked ||
                !!(
                  predictionState?.cycle === cycle &&
                  predictionState?.innings === innings &&
                  predictionState?.over === predictionOver
                )
              }
              onClick={savePrediction}
            >
              {predictionState?.innings === innings &&
              predictionState?.over === predictionOver
                ? "Prediction locked"
                : "Lock my prediction"}
            </button>
          ) : (
            <Link className="prediction-signin" to="/login">
              Sign in to make a prediction
            </Link>
          )}
          {predictionNotice && (
            <p className="prediction-feedback" role="status">
              {predictionNotice}
            </p>
          )}
          {predictionState?.cycle === cycle &&
            predictionState?.innings === innings && (
              <p className="prediction-feedback" role="status">
                Your pick for Over {predictionState.over + 1}:{" "}
                {predictionState.bucket} runs
              </p>
            )}
          <div className="leaderboard">
            <Leaderboard id={id} />
          </div>
        </section>
      )}
      {tab === "Chat" && (
        <section className="card match-panel chat-panel">
          <p className="panel-eyebrow">FAN LOUNGE</p>
          <h2>Fan chat</h2>
          <p className="subtle">Discuss the match with other fans.</p>
          <div className="chat-list" ref={chatListRef} role="log" aria-label="Recent fan messages" aria-live="polite">
            {!messages.some((message) => message.type === "chat" && !!message.userId) && (
              <p className="empty">No messages yet. Start the conversation.</p>
            )}
            {messages
              .filter((message) => message.type === "chat" && !!message.userId)
              .slice(-50)
              .map((message, index) => {
                const own = !!chatUserId && String(message.userId) === String(chatUserId);
                const date = message.createdAt ? new Date(message.createdAt) : null;
                const time = date && !Number.isNaN(date.getTime())
                  ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                  : "";
                return (
                  <div className={`chat-message ${own ? "own" : "other"}`} key={message.id ?? message._id ?? index}>
                    {!own && <span className="chat-avatar" aria-hidden="true">{String(message.name || "F").slice(0, 1).toUpperCase()}</span>}
                    <div className="chat-bubble">
                      {!own && <strong>{message.name ?? "Fan"}</strong>}
                      <p>{message.text}</p>
                      {time && <time dateTime={date!.toISOString()}>{time}</time>}
                    </div>
                  </div>
                );
              })}
          </div>
          {token ? (
            <form className="chat-composer" onSubmit={chat}>
              <input
                maxLength={300}
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label="Chat message"
                placeholder="Write a message…"
              />
              <button disabled={!text.trim()}>Send</button>
            </form>
          ) : (
            <Link className="chat-signin" to="/login" state={{ from: `/match/${id}` }}>Sign in to chat</Link>
          )}
        </section>
      )}
      {tab === "Ask" && (
        <section className="card match-panel ask-panel">
          <p className="panel-eyebrow">MATCH ASSISTANT</p>
          <h2>Ask the match</h2>
          <p className="subtle">Get answers from the recorded match statistics.</p>
          <div className="suggestions">
            {[
              "What is the score?",
              "Who is top scorer?",
              "What is the run rate?",
              "How is the partnership?",
            ].map((q) => (
              <button key={q} onClick={() => setQuestion(q)}>
                {q}
              </button>
            ))}
          </div>
          <form onSubmit={ask}>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              aria-label="Match question"
              placeholder="Ask about recorded match stats"
            />
            <button type="button" onClick={speak} aria-label="Speak question">
              🎙
            </button>
            <button>Ask</button>
          </form>
          {answer && <p className="answer" role="status">{answer}</p>}
        </section>
      )}
      <Link className="back" to="/">
        ← All matches
      </Link>
    </main>
  );
}
function Leaderboard({ id }: { id: string }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    let active = true;
    const refresh = () =>
      fetch(`${API}/api/matches/${id}/leaderboard`)
        .then((r) => r.json())
        .then((d) => {
          if (active) setRows(d.leaderboard ?? []);
        })
        .catch(() => {});
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [id]);
  return (
    <div>
      <h3>Leaderboard</h3>
      {rows.length ? (
        rows.map((r) => (
          <p className="stat-row" key={r.userId}>
            #{r.rank} {r.name}
            <span>
              {r.points} pts · {r.accuracy}%
            </span>
          </p>
        ))
      ) : (
        <p className="subtle">
          No points yet. Scores appear after an over is completed.
        </p>
      )}
    </div>
  );
}
function ProfilePage() {
  const user = JSON.parse(localStorage.getItem("krikbuzz_user") || "null");
  if (!user) return <Navigate to="/login" replace />;
  return (
    <main className="auth">
      <header className="auth-nav">
        <Link to="/">← Home</Link>
        <ThemeToggle />
      </header>
      <div className="profile-card">
        <span className="profile-avatar large">
          {String(user.name || "F")
            .slice(0, 1)
            .toUpperCase()}
        </span>
        <h1>{user.name}</h1>
        <p className="profile-email">{user.email}</p>
        <span className="profile-role">{user.role}</span>
        <div className="profile-actions">
          <button
            onClick={() => {
              localStorage.removeItem("krikbuzz_token");
              localStorage.removeItem("krikbuzz_user");
              location.href = "/";
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
function ProtectedMatch() {
  const location = useLocation();
  return localStorage.getItem("krikbuzz_token") ? (
    <MatchCentre />
  ) : (
    <Navigate to="/login" state={{ from: location.pathname }} replace />
  );
}
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/match/:id" element={<ProtectedMatch />} />
      <Route
        path="*"
        element={
          <main>
            <h1>Page not found</h1>
            <Link to="/">Return home</Link>
          </main>
        }
      />
    </Routes>
  );
}
