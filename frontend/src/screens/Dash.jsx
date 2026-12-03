// Dashboard building blocks: referral flow, KPI tiles, activity heatmap, signals, leaderboard, inventory.
import { useState } from "react";
import { Icon } from "../ui";

const fmt = (n) => (n == null ? "—" : Number(n).toLocaleString("en-IN"));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);

// Smooth path through points (Catmull-Rom → cubic Bézier)
function smooth(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

// ------------------------------------------------------------------ Referral flow
const STEP_SHORT = { "Coupons issued": "Issued", "Friends visited": "Friend came", "Day 1 redeemed": "Day 1", "Day 2 redeemed": "Day 2", "Started a trial": "Trial", "Completed the trial": "Trial done", "Joined CVC": "CVC" };

export function FlowHero({ rows, period, dark = true, note }) {
  const top = Math.max(rows[0][1], 1);
  const n = rows.length, W = 700, H = 150, mid = H / 2;
  const hs = rows.map(([, v]) => (v ? Math.max(0.07, v / top) : 0.025) * (H - 16));
  const xs = rows.map((_, i) => (W / n) * (i + 0.5));
  const upper = [[0, mid - hs[0] / 2], ...xs.map((x, i) => [x, mid - hs[i] / 2]), [W, mid - hs[n - 1] / 2]];
  const lower = [[0, mid + hs[0] / 2], ...xs.map((x, i) => [x, mid + hs[i] / 2]), [W, mid + hs[n - 1] / 2]].reverse();
  const band = smooth(upper) + " L" + smooth(lower).slice(1) + " Z";
  const issued = rows[0][1], cvc = rows[n - 1][1], friends = rows[1][1];
  const end = pct(cvc, issued);
  const gid = dark ? "fg-d" : "fg-l";
  return (
    <section className={"dx-flow" + (dark ? " dark" : "")}>
      <div className="dx-flow-head">
        <div>
          <p className="dx-kick">Referral flow · {period}</p>
          <h2 className="dx-headline"><span className="num">{fmt(issued)}</span> coupons <span className="arr">→</span> <span className="num">{fmt(friends)}</span> friends <span className="arr">→</span> <span className="num gold">{fmt(cvc)}</span> CVC</h2>
        </div>
        <div className="dx-big">
          <span className="num">{end == null ? "—" : end + "%"}</span>
          <small>of coupons became<br />a CVC member</small>
        </div>
      </div>
      <div className="dx-stream">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={gid} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor={dark ? "#2F7D6D" : "#0F5B48"} stopOpacity={dark ? ".95" : ".85"} />
              <stop offset=".55" stopColor={dark ? "#3E9A84" : "#2F7D6D"} stopOpacity={dark ? ".75" : ".55"} />
              <stop offset="1" stopColor="#D9B865" stopOpacity=".95" />
            </linearGradient>
          </defs>
          {xs.slice(1).map((x, i) => <line key={i} x1={x - W / n / 2} x2={x - W / n / 2} y1="4" y2={H - 4} className="dx-grid" vectorEffect="non-scaling-stroke" />)}
          <path d={band} fill={`url(#${gid})`} />
        </svg>
        <div className="dx-cols" style={{ gridTemplateColumns: `repeat(${n},minmax(0,1fr))` }}>
          {rows.map(([l, v], i) => (
            <div key={l} className="dx-col">
              <span className="v num">{fmt(v)}</span>
              <span className="l">{STEP_SHORT[l] || l}</span>
              {i > 0 && <span className="p">{pct(v, rows[i - 1][1]) == null ? "—" : pct(v, rows[i - 1][1]) + "%"}</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="dx-flow-list">
        {rows.map(([l, v], i) => (
          <div key={l} className="r">
            <span className="l">{l}</span>
            <span className="b"><i style={{ width: (v ? Math.max(3, (v / top) * 100) : 0) + "%" }} /></span>
            <span className="v num">{fmt(v)}{i > 0 && <small>{pct(v, rows[i - 1][1]) == null ? "" : pct(v, rows[i - 1][1]) + "%"}</small>}</span>
          </div>
        ))}
      </div>
      <p className="dx-note">{note || "Only friends who came on a coupon issued in this period. Each % is the share of the step before. The cards below count everyone, including walk-ins, members added directly and coupons from earlier."}</p>
    </section>
  );
}

// ------------------------------------------------------------------ KPI tiles
function Spark({ data, color, id }) {
  const w = 200, h = 44;
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => [i * (w / Math.max(1, data.length - 1)), h - 4 - (v / max) * (h - 10)]);
  const line = smooth(pts);
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".22" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L${w} ${h} L0 ${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="3" fill={color} />
    </svg>
  );
}

export function KpiTiles({ data, label }) {
  const items = [["Friends visited", "visits", "#0F5B48"], ["Completed Day 2", "d2", "#0F5B48"], ["Trials started", "trials", "#B48A2C"], ["Joined CVC", "cvc", "#B48A2C"]];
  return (
    <div className="dx-kpis">
      {items.map(([l, k, col]) => {
        const dl = data.deltas ? data.deltas[k] : null;
        return (
          <div key={k} className="dx-kpi">
            <span className="l"><i style={{ background: col }} />{l}</span>
            <span className="v num">{fmt(data.kpis[k])}</span>
            {data.via_coupon && data.kpis[k] > 0 && <span className="via muted">{fmt(data.via_coupon[k])} through a coupon · {fmt(Math.max(0, data.kpis[k] - data.via_coupon[k]))} other ways</span>}
            <span className="d">
              {data.range === "all" ? <span className="muted">Since launch</span>
                : dl == null ? <span className="muted">No earlier data</span>
                : <><span className={"chg " + (dl > 0 ? "up" : dl < 0 ? "down" : "")}>{dl > 0 ? "↑" : dl < 0 ? "↓" : "→"} {Math.abs(dl)}%</span><span className="muted">vs previous {label}</span></>}
            </span>
            <Spark data={data.spark[k]} color={col} id={"sp-" + k} />
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ Activity heatmap
const DOW = ["Mon", "", "Wed", "", "Fri", "", "Sun"];
export function Heatmap({ heat, title = "Activity" }) {
  const days = heat.days, start = new Date(heat.start + "T00:00");
  const weeks = Math.ceil(days.length / 7);
  const vals = days.filter((x) => x != null);
  const max = Math.max(...vals, 1);
  const total = vals.reduce((a, b) => a + b, 0);
  const lvl = (v) => (v == null ? -1 : v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  const byDow = [0, 0, 0, 0, 0, 0, 0];
  days.forEach((v, i) => { if (v) byDow[i % 7] += v; });
  const busiest = total ? ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"][byDow.indexOf(Math.max(...byDow))] : null;
  const months = [];
  for (let w = 0; w < weeks; w++) {
    const dt = new Date(start); dt.setDate(dt.getDate() + w * 7);
    const m = dt.toLocaleDateString("en-IN", { month: "short" });
    months.push(w === 0 || months.filter(Boolean).slice(-1)[0] !== m ? m : "");
  }
  // keep each month label once
  const seen = new Set();
  const mLabels = months.map((m) => (m && !seen.has(m) ? (seen.add(m), m) : ""));
  return (
    <section className="panel dx-heat">
      <div className="dx-ph"><p className="eyebrow">{title} · last 12 weeks</p><span className="dx-pill num">{fmt(total)}</span></div>
      <div className="hm" style={{ gridTemplateColumns: `22px repeat(${weeks},minmax(0,1fr))` }}>
        <span />
        {mLabels.map((m, i) => <span key={"m" + i} className="ml">{m}</span>)}
        {[0, 1, 2, 3, 4, 5, 6].map((r) => [
          <span key={"d" + r} className="dl">{DOW[r]}</span>,
          ...Array.from({ length: weeks }, (_, w) => {
            const i = w * 7 + r, v = days[i];
            const dt = new Date(start); dt.setDate(dt.getDate() + i);
            return <span key={i} className={"c l" + lvl(v)} title={v == null ? "" : `${dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}: ${v} action${v === 1 ? "" : "s"}`} />;
          }),
        ])}
      </div>
      <div className="dx-legend">
        <span className="muted">{busiest ? `Busiest on ${busiest}` : "No activity yet"}</span>
        <span className="sc"><span className="muted">Less</span>{[0, 1, 2, 3, 4].map((l) => <span key={l} className={"c l" + l} />)}<span className="muted">More</span></span>
      </div>
      <p className="dx-note-l">Coupons issued, friends registered, Day 1 / Day 2 visits and trial days marked.</p>
    </section>
  );
}

// ------------------------------------------------------------------ Signals (grouped attention)
export function Signals({ items, ctx }) {
  if (!items.length) return (
    <section className="dx-signals clear" data-tour="signals"><span className="ic good"><Icon name="check" size={16} /></span><b>All clear.</b><span className="muted">No club needs your attention right now.</span></section>
  );
  const stock = items.filter((a) => a.kind === "stock"), quiet = items.filter((a) => a.kind === "quiet"), start = items.filter((a) => a.kind === "start");
  const rest = items.filter((a) => !["stock", "quiet", "start"].includes(a.kind));
  const out = stock.filter((a) => a.level === "bad");
  const groups = [];
  if (stock.length) groups.push({ k: "stock", tone: out.length ? "bad" : "warn", icon: "coupon", title: out.length ? `${out.length} out of coupons${stock.length > out.length ? `, ${stock.length - out.length} running low` : ""}` : `${stock.length} club${stock.length > 1 ? "s" : ""} running low on coupons`,
    chips: stock.map((a) => ({ label: a.title.split(":")[0], sub: a.level === "bad" ? "0 left" : a.title.split(": ")[1].replace(" coupons left", " left"), go: () => ctx.go("allocate", a.club) })), cta: "Allocate" });
  if (quiet.length) groups.push({ k: "quiet", tone: "info", icon: "alert", title: `${quiet.length} club${quiet.length > 1 ? "s" : ""} quiet for 7+ days`, chips: quiet.map((a) => ({ label: a.title.replace(" quiet for 7+ days", ""), go: () => ctx.go("club", a.club) })) });
  if (start.length) groups.push({ k: "start", tone: "warn", icon: "users", title: `${start.length} club${start.length > 1 ? "s" : ""} not started`, chips: start.map((a) => ({ label: a.title.replace(" not started", ""), go: () => ctx.go("club", a.club) })) });
  rest.forEach((a, i) => groups.push({ k: "r" + i, tone: a.level === "bad" ? "bad" : a.level === "info" ? "info" : "warn", icon: a.kind === "resets" ? "key" : "users", title: a.title, text: a.text, go: () => (a.kind === "resets" ? ctx.go("resets") : ctx.go("clubs")) }));
  return (
    <section className="dx-signals" data-tour="signals">
      <div className="dx-ph"><p className="eyebrow">Needs attention</p><span className="dx-pill warn num">{groups.length}</span></div>
      {groups.map((g) => {
        const Wrap = g.go ? "button" : "div";
        return (
          <Wrap key={g.k} className={"sg " + g.tone} onClick={g.go}>
            <span className={"ic " + g.tone}><Icon name={g.icon} size={16} /></span>
            <span className="t"><b>{g.title}</b>{g.text && <i>{g.text}</i>}
              {g.chips && <span className="sch">{g.chips.slice(0, 12).map((c) => <button key={c.label} className="sc" onClick={c.go}>{c.label}{c.sub && <em>{c.sub}</em>}</button>)}{g.chips.length > 12 && <span className="muted">+{g.chips.length - 12} more</span>}</span>}
            </span>
            {g.go && <Icon name="chev" size={16} />}
          </Wrap>
        );
      })}
    </section>
  );
}

// ------------------------------------------------------------------ Club leaderboard
export function Leaderboard({ clubs, ctx }) {
  const [all, setAll] = useState(false);
  const active = clubs.filter((c) => c.is_active);
  const list = all ? clubs : active.slice(0, 8);
  const maxV = Math.max(...clubs.map((c) => c.visits), 1);
  return (
    <section className="panel dx-board" data-tour="leaderboard">
      <div className="dx-ph"><div><p className="eyebrow">Club leaderboard</p><span className="muted" style={{ fontSize: 12.5 }}>Ranked by trial → CVC conversion</span></div><span className="dx-pill num">{active.length} clubs</span></div>
      {clubs.length === 0 ? <p className="muted">No clubs yet. Add one in Clubs or Import from Excel.</p> : <div className="lb">
        <div className="lb-h"><span /><span>Club</span><span>Friends visited</span><span className="r">Conversion</span><span className="r">Stock</span></div>
        {list.map((c, i) => {
          const health = !c.is_active ? "off" : c.stock === 0 ? "bad" : c.stock < 20 ? "warn" : "good";
          return (
            <button key={c.id} className="lb-r" onClick={() => ctx.go("club", c.id)}>
              <span className={"rk" + (i < 3 && c.conversion ? " m" + (i + 1) : "")}>{i + 1}</span>
              <span className="nm"><b>{c.name}</b><i>{[c.city, c.mine ? "your club" : c.owner || "no owner yet"].filter(Boolean).join(" · ")}</i></span>
              <span className="vb"><span className="bar"><i style={{ width: (c.visits / maxV) * 100 + "%" }} /></span><span className="num">{fmt(c.visits)}</span><small className="muted num">{c.d2} D2 · {c.cvc} CVC</small></span>
              <span className="cv r num">{c.conversion == null ? <span className="muted">—</span> : <><b>{c.conversion}</b>%</>}</span>
              <span className={"st r num " + health}><i />{fmt(c.stock)}</span>
            </button>
          );
        })}
      </div>}
      {active.length > 8 && <button className="linkbtn" style={{ alignSelf: "flex-start" }} onClick={() => setAll(!all)}>{all ? "Show top 8" : `Show all ${clubs.length} clubs`}</button>}
    </section>
  );
}

// ------------------------------------------------------------------ Coupon inventory
export function Inventory({ inv, ctx }) {
  const segs = [["Not allotted", inv.free, "#D9D3C4"], ["In club stock", inv.with_clubs, "#7FB3A5"], ["Deactivated", inv.off || 0, "#9AA19D"], ["Waiting for a friend", inv.waiting, "#D9B865"], ["Friend came", inv.used, "#0F5B48"], ["Expired", inv.expired, "#C77B72"]].filter(([l, v]) => l !== "Deactivated" || v);
  const total = Math.max(inv.printed, 1);
  return (
    <section className="panel dx-inv">
      <div className="dx-ph"><p className="eyebrow">Coupon inventory</p><button className="linkbtn" onClick={() => ctx.go("coupons")}>Manage</button></div>
      <div className="big"><span className="num">{fmt(inv.printed)}</span><small>printed in {inv.batches} batch{inv.batches === 1 ? "" : "es"}</small></div>
      <div className="seg" role="img" aria-label="Coupon inventory split">{segs.map(([l, v, c]) => v ? <i key={l} style={{ flexGrow: v, background: c }} title={`${l}: ${v}`} /> : null)}</div>
      <div className="lg">{segs.map(([l, v, c]) => <span key={l}><i style={{ background: c }} /><span className="l">{l}</span><b className="num">{fmt(v)}</b><small className="num">{v && v / total < 0.01 ? "<1" : Math.round((v / total) * 100)}%</small></span>)}</div>
    </section>
  );
}

export function Pulse({ seen, total, ctx }) {
  const f = total ? seen / total : 0, r = 30, c = 2 * Math.PI * r;
  return (
    <section className="panel dx-pulse">
      <div className="dx-ph"><p className="eyebrow">Club Owner logins · 7 days</p><button className="linkbtn" onClick={() => ctx.go("audit")}>Activity</button></div>
      <div className="row">
        <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
          <circle cx="38" cy="38" r={r} fill="none" stroke="#EFEBE2" strokeWidth="8" />
          <circle cx="38" cy="38" r={r} fill="none" stroke="#0F5B48" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(c * f).toFixed(1)} ${c.toFixed(1)}`} transform="rotate(-90 38 38)" />
          <text x="38" y="43" textAnchor="middle" className="rt">{Math.round(f * 100)}%</text>
        </svg>
        <div><span className="n num">{seen}<small> / {total}</small></span><span className="muted">active clubs whose Owner logged in this week</span></div>
      </div>
    </section>
  );
}

export function Inviters({ list, title = "Top inviters" }) {
  const max = Math.max(...list.map((t) => t.friends), 1);
  return (
    <section className="panel dx-inviters">
      <div className="dx-ph"><p className="eyebrow">{title}</p></div>
      {!list.length ? <p className="muted">No friends have visited in this period yet.</p> : list.map((t, i) => (
        <div key={t.id + "-" + i} className="iv">
          <span className="av">{(t.name || "?").replace(/^Test · /, "").slice(0, 1)}</span>
          <span className="t"><b>{t.name}</b>{t.club && <i>{t.club}</i>}<span className="bar"><i style={{ width: (t.friends / max) * 100 + "%" }} /><em style={{ width: (t.converted / max) * 100 + "%" }} /></span></span>
          <span className="n num"><b>{t.friends}</b><small>{t.converted} joined</small></span>
        </div>
      ))}
      {list.length > 0 && <p className="dx-note-l"><i className="k1" /> friends who came <i className="k2" /> went on to a trial or CVC</p>}
    </section>
  );
}

// ------------------------------------------------------------------ Club stock gauge
export function StockGauge({ stock }) {
  const days = stock.days_left, scale = 60;
  const f = days == null ? (stock.stock ? 1 : 0) : Math.min(1, days / scale);
  const tone = stock.stock === 0 ? "bad" : days != null && days < 14 ? "warn" : "good";
  return (
    <section className="panel dx-stock">
      <div className="dx-ph"><p className="eyebrow">Coupon stock</p><span className={"dx-pill " + tone}>{tone === "bad" ? "Empty" : tone === "warn" ? "Running low" : "Healthy"}</span></div>
      <div className="big"><span className="num">{fmt(stock.stock)}</span><small>coupons left{days != null ? ` · about ${days} days at this pace` : ""}</small></div>
      <div className={"meter " + tone}><i style={{ width: f * 100 + "%" }} /><span className="tk" style={{ left: (14 / scale) * 100 + "%" }} title="2 weeks" /></div>
      <div className="mt"><span>0</span><span>2 wks</span><span>{scale}+ days</span></div>
      <div className="chips">{stock.batches.map((b) => <span key={b.batch} className="dx-chip num stock-chip" style={b.color ? { "--bc": b.color } : null} title={`Valid ${b.valid_days} days after issue`}><i className="cdot" style={{ background: b.color, margin: 0 }} />{b.batch} {b.first === b.last ? `#${b.first}` : `#${b.first}–#${b.last}`} · {b.count}</span>)}</div>
      <p className="dx-note-l">{stock.batches.length ? `${stock.issued_30} issued in the last 30 days${stock.valid_days.length ? ` · valid ${stock.valid_days.join(" / ")} days after issue` : ""}${stock.off ? ` · ${stock.off} deactivated, not counted` : ""}` : stock.off ? `No coupons to issue. ${stock.off} deactivated.` : "No coupons yet. The Super Admin allocates a range."}</p>
    </section>
  );
}

export function CoachBoard({ coaches }) {
  const max = Math.max(...coaches.map((c) => c.issued + c.trials + c.cvc), 1);
  return (
    <section className="panel dx-coaches">
      <div className="dx-ph"><p className="eyebrow">Coaches</p><span className="dx-legend2"><i className="a" />Coupons <i className="b" />Trials <i className="c" />CVC</span></div>
      {coaches.length === 0 ? <p className="muted">No coaches yet.</p> : coaches.slice(0, 6).map((c, i) => (
        <div key={c.id} className="cb">
          <span className={"rk" + (i === 0 && c.cvc ? " m1" : "")}>{i + 1}</span>
          <span className="t"><b>{c.name}</b><span className="stk" style={{ width: Math.max(4, ((c.issued + c.trials + c.cvc) / max) * 100) + "%" }}><i className="a" style={{ flexGrow: c.issued }} /><i className="b" style={{ flexGrow: c.trials }} /><i className="c" style={{ flexGrow: c.cvc }} /></span></span>
          <span className="n num">{c.issued} · {c.trials} · <b>{c.cvc}</b></span>
        </div>
      ))}
    </section>
  );
}
