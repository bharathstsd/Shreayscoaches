import { useState } from "react";
import { api } from "../api";
import { daysAgo, Empty, Field, fmtDate, Icon, Kv, Loading, Sheet, today, useAction, useLoad } from "../ui";

export function Launch({ ctx }) {
  const tiles = [["desk", "Coupon desk", "desk"], ["users", "Customers", "customers"], ["ref", "Referrals", "referrals"],
    ["trial", "3-day trials", "trials"], ["star", "CVC conversion", "cvc"], ["award", "Weekly results", "weekly"]];
  return (
    <div className="tiles">
      {tiles.map(([ic, label, to]) => (
        <button key={label} className="tile" onClick={() => ctx.go(to)}><span className="ic"><Icon name={ic} /></span><b>{label}</b></button>
      ))}
    </div>
  );
}

export function More({ ctx }) {
  const items = ctx.inClub ? [
    ["desk", "desk", "Coupon desk", "Issue, friend's visit, Day 1 and Day 2"],
    ["coach", "coaches", "Wellness coaches", "Head coach and coaches"],
    ...(ctx.role !== "SUPERVISOR" ? [["tree", "tree", "Referral trees", "Who referred whom"], ["history", "past", "Past records", "Old coupons, Day 1 / Day 2 and trial dates"]] : []),
    ["key", "password", "Change my password", "For your own account only"],
  ] : [
    ["users", "users", "Users", "Super Admins and Club Owner logins"], ["key", "resets", "Password resets", "Requests from the login page"],
    ["upload", "import", "Import from Excel", "Clubs, Club Owners and coaches"], ["log", "audit", "Activity log", "Logins and every change"],
    ["key", "password", "Change my password", "For your own account only"],
  ];
  return (
    <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))" }}>
      {items.map(([ic, to, label, sub]) => (
        <button key={to} className="row" onClick={() => ctx.go(to)}>
          <span style={{ width: 40, height: 40, borderRadius: 10, background: "var(--mint)", color: "var(--emerald)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name={ic} size={20} /></span>
          <span className="grow"><b>{label}</b><span className="muted">{sub}</span></span><Icon name="chev" size={18} />
        </button>
      ))}
    </div>
  );
}

export function ProgramTabs({ ctx, current }) {
  return (
    <div className="chips scroll" role="tablist" aria-label="Programs">
      {[["trials", "3-day trials"], ["cvc", "CVC membership"], ["weekly", "Weekly results"], ...(ctx.role !== "SUPERVISOR" ? [["past", "Past dates"]] : [])].map(([k, l]) => (
        <button key={k} data-tour={"prog-" + k} role="tab" aria-selected={current === k} className={"chip" + (current === k ? " on" : "")} onClick={() => ctx.go(k)}>{l}</button>
      ))}
    </div>
  );
}

// One trial: dated day chips, one "Mark Day N" button, undo only for today's mark.
export function TrialCard({ ctx, t, onChange, bare }) {
  const [run, busy] = useAction();
  const [undo, setUndo] = useState(false);
  const [reason, setReason] = useState("");
  const canFix = ctx.isAdmin || ctx.role === "OWNER";
  const mine = canFix || t.created_by === ctx.user.id;
  async function mark() {
    const r = await run(() => api(`trials/${t.id}`, { method: "PATCH", club: ctx.club, body: { mark: t.next_day } }),
      (x) => (x.days.every(Boolean) ? `${t.customer_name} completed the 3-day trial.` : `Day ${t.next_day} marked for ${t.customer_name}.`));
    if (r) onChange();
  }
  async function doUndo() {
    const r = await run(() => api(`trials/${t.id}`, { method: "PATCH", club: ctx.club, body: { undo: t.undo_day, reason } }), `Day ${t.undo_day} unmarked.`);
    if (r) { setUndo(false); setReason(""); onChange(); }
  }
  const body = (
    <>
      {!bare && <div className="tc-head">
        <button className="linkbtn" style={{ padding: 0, fontWeight: 600, textDecoration: "none", color: "var(--ink)", textAlign: "left" }} onClick={() => ctx.go("customer", t.customer)}>{t.customer_name}</button>
        <span className={"pill " + t.tone}>{t.label}</span></div>}
      {bare && <div className="rowflex"><b style={{ fontSize: 17 }}>3-day trial</b><span className={"pill " + t.tone}>{t.label}</span></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 6 }}>
        {t.days.map((x, i) => (
          <div key={i} className={"tday" + (x ? " on" : t.next_day === i + 1 ? " next" : "")}><b>Day {i + 1}</b><span>{x ? fmtDate(t.days_at[i]) || "Done" : t.next_day === i + 1 ? (t.can_mark ? "Today" : "Tomorrow") : "—"}</span></div>
        ))}
      </div>
      {t.comp_today && !t.member && <p className="muted" style={{ margin: 0, fontSize: 13 }}>Complimentary visit was today, so Day 1 starts tomorrow.</p>}
      {t.member ? null : t.next_day ? (
        <button className="btn" disabled={!t.can_mark || !mine || busy} onClick={mark}>{t.can_mark ? `Mark Day ${t.next_day} attended` : `Day ${t.next_day} can be marked tomorrow`}</button>
      ) : (
        <button className="btn gold" onClick={() => ctx.go("cvc", t.customer)}>Convert to CVC</button>
      )}
      {t.undo_day && canFix && !undo && <button className="linkbtn" style={{ alignSelf: "flex-start" }} onClick={() => setUndo(true)}>Undo today's Day {t.undo_day} (marked by mistake)</button>}
      {undo && <>
        <Field label="Why undo it?" id={"ur" + t.id} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. marked the wrong person" />
        <div className="btns"><button className="btn ghost" onClick={() => setUndo(false)}>Cancel</button><button className="btn danger" disabled={!reason.trim() || busy} onClick={doUndo}>Undo Day {t.undo_day}</button></div>
      </>}
    </>
  );
  return bare ? body : <div className="card">{body}</div>;
}

export function Trials({ ctx }) {
  const { data, error, reload } = useLoad("trials", { club: ctx.club });
  const custs = useLoad("customers?limit=500", { club: ctx.club });
  const [run, busy] = useAction();
  const [starting, setStarting] = useState(false);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("active");
  if (error) return <p className="err">{error}</p>;
  if (!data) return <Loading />;
  async function start(c) {
    const r = await run(() => api("trials", { method: "POST", club: ctx.club, body: { club: ctx.club, customer: c.id } }), `3-day trial started for ${c.name}.`);
    if (r) { setStarting(false); reload(); custs.reload(); }
  }
  const groups = {
    active: data.filter((t) => !t.member && !t.days.every(Boolean)),
    done: data.filter((t) => !t.member && t.days.every(Boolean)),
    cvc: data.filter((t) => t.member),
  };
  const list = tab === "all" ? data : groups[tab];
  const eligible = (custs.data || []).filter((c) => ["New", "Visitor"].includes(c.stage) && (!q || (c.name + c.mobile).toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <ProgramTabs ctx={ctx} current="trials" />
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <p className="muted" style={{ maxWidth: "62ch", margin: 0 }}>One trial per mobile number. Mark each day when they attend: in order, one day per date. After Day 3 the trial is complete and they can join CVC.</p>
        <button className="btn" style={{ width: "auto" }} onClick={() => setStarting(true)}>+ Start a trial</button>
      </div>
      <div className="fchips">
        {[["active", "In progress"], ["done", "Ready for CVC"], ["cvc", "Joined CVC"], ["all", "All"]].map(([k, l]) => <button key={k} className={"chip" + (tab === k ? " on" : "")} onClick={() => setTab(k)}>{l}<span className="n">{k === "all" ? data.length : groups[k].length}</span></button>)}
      </div>
      {list.length === 0 && <Empty>{tab === "active" ? "No trials in progress." : "Nothing here yet."}</Empty>}
      <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(290px,1fr))" }}>
        {list.map((t) => <TrialCard key={t.id} ctx={ctx} t={t} onChange={reload} />)}
      </div>
      {starting && (
        <Sheet title="Start a 3-day trial" onClose={() => setStarting(false)}>
          <input className="inp" placeholder="Search name or mobile" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customer" />
          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "50vh", overflowY: "auto" }}>
            {eligible.length === 0 && <p className="muted">No customers without a trial. Add the customer first.</p>}
            {eligible.map((c) => <button key={c.id} className="row" disabled={busy} onClick={() => start(c)}><span className="grow"><b>{c.name}</b><span className="muted">{c.mobile}</span></span><span className="tag">Start</span></button>)}
          </div>
        </Sheet>
      )}
    </>
  );
}

export function Cvc({ ctx, arg }) {
  const cand = useLoad("cvc?candidates=1", { club: ctx.club });
  const [sel, setSel] = useState(arg ? Number(arg) : null);
  const [date, setDate] = useState(today());
  const [joined, setJoined] = useState(null);
  const [run, busy] = useAction();
  if (cand.error) return <p className="err">{cand.error}</p>;
  if (!cand.data) return <Loading />;
  const ready = cand.data.ready;
  const c = ready.find((x) => x.customer === sel);
  // CVC starts on or after the day the trial ended, and within the last 7 days
  const dates = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [daysAgo(n), n === 0 ? "Today" : n === 1 ? "Yesterday" : `${n} days ago`]).filter(([iso]) => !c || iso >= c.earliest);
  const pick = (x) => { setSel(x.customer); setDate(today()); setJoined(null); };
  async function convert() {
    const r = await run(() => api("cvc", { method: "POST", club: ctx.club, body: { club: ctx.club, customer: sel, start_date: date } }), `${c.name} is now a CVC member.`);
    if (r) { setJoined({ id: c.customer, name: c.name }); setSel(null); setDate(today()); cand.reload(); }
  }
  return (
    <>
      <ProgramTabs ctx={ctx} current="cvc" />
      <p className="muted" style={{ maxWidth: "62ch", margin: 0 }}>Customers who finished all 3 trial days, ready to join CVC. Membership starts on or after the day the trial ended, and no more than 7 days back.</p>
      {joined && (
        <div className="nextup">
          <span><b>✓ {joined.name} joined CVC.</b><br /><span className="muted">Give them their CVC coupon now so they can invite a friend.</span></span>
          <span className="rowflex"><button className="btn gold" style={{ width: "auto" }} onClick={() => ctx.go("desk", `c${joined.id}-CVC`)}>Issue CVC coupon</button><button className="btn ghost" style={{ width: "auto" }} onClick={() => setJoined(null)}>Later</button></span>
        </div>
      )}
      <div className="split">
        <div className="card">
          <p className="lbl">1 · Ready to join ({ready.length})</p>
          {ready.length === 0 && <p className="muted">Nobody has finished a trial and is waiting to join.{cand.data.in_trial ? ` ${cand.data.in_trial} still in a trial: they'll show up here after Day 3.` : ""}</p>}
          {ready.map((x) => <button key={x.customer} className={"row" + (sel === x.customer ? " on" : "")} onClick={() => pick(x)}><span className="grow"><b>{x.name}</b><span style={{ fontSize: 12 }}>{mobFmt(x.mobile)} · trial ended {fmtDate(x.trial_ended)}</span></span>{sel === x.customer && <span className="tag gold">Selected</span>}</button>)}
          {ready.length > 0 && cand.data.in_trial > 0 && <p className="muted" style={{ fontSize: 13 }}>{cand.data.in_trial} more still in a trial. <button className="linkbtn" onClick={() => ctx.go("trials")}>See trials</button></p>}
        </div>
        <div className="card">
          <p className="lbl">2 · Membership start date</p>
          {!c ? <p className="muted">Choose a customer first.</p> : <>
            <div className="chips">{dates.map(([iso, label]) => <button key={iso} className={"chip" + (date === iso ? " on" : "")} onClick={() => setDate(iso)}>{label}</button>)}</div>
            <p className="muted">{c.name}'s trial ended {fmtDate(c.trial_ended)}, so CVC can start from {fmtDate(c.earliest)}.</p>
          </>}
          <button className="btn" style={{ width: "100%" }} disabled={!(c && date) || busy} onClick={convert}>{c ? `Convert ${c.name} to CVC` : "Convert to CVC"}</button>
        </div>
      </div>
    </>
  );
}

const mobFmt = (m) => (m && m.length === 10 ? `${m.slice(0, 5)} ${m.slice(5)}` : m || "");

export function Weekly({ ctx }) {
  const custs = useLoad("customers?limit=500", { club: ctx.club });
  const results = useLoad("weekly", { club: ctx.club });
  const [run, busy] = useAction();
  const [form, setForm] = useState(null);
  if (!custs.data || !results.data) return <Loading />;
  const members = custs.data.filter((c) => c.stage === "CVC member");
  const monday = (() => { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); })();
  const thisWeek = Object.fromEntries(results.data.filter((w) => w.week_start === monday).map((w) => [w.customer, w]));
  const canApprove = ctx.isAdmin || ctx.role === "OWNER";
  const reload = () => { results.reload(); custs.reload(); };
  async function markDone(c, extra) {
    const r = await run(() => api("weekly", { method: "POST", club: ctx.club, body: { club: ctx.club, customer: c.id, week_start: monday, ...(extra || {}) } }), `Checkup done for ${c.name}.`);
    if (r) { setForm(null); reload(); }
  }
  // Owner/Admin: approving the award and issuing the coupon is one tap
  async function issueWeekly(w) {
    if (!w.award_approved) {
      const ok = await run(() => api(`weekly/${w.id}/approve`, { method: "POST", club: ctx.club }));
      if (!ok) return;
    }
    ctx.go("desk", `c${w.customer}-WEEKLY`);
  }
  const action = (w, old) => w.has_coupon ? <span className="tag gold">Coupon given</span>
    : old && !w.award_approved ? null
    : canApprove ? <button className="chip act" disabled={busy} onClick={() => issueWeekly(w)}>Issue weekly coupon</button>
    : w.award_approved ? <button className="chip act" onClick={() => ctx.go("desk", `c${w.customer}-WEEKLY`)}>Issue weekly coupon</button>
    : <span className="tag">Owner approves the coupon</span>;
  const todo = members.filter((c) => !thisWeek[c.id]), done = members.filter((c) => thisWeek[c.id]);
  return (
    <>
      <ProgramTabs ctx={ctx} current="weekly" />
      <p className="muted" style={{ margin: 0 }}>Mark each CVC member's checkup for the week. After the checkup you can give them a Weekly Results coupon in one tap.</p>
      <div className="split">
        <div className="card">
          <p className="lbl">This week (from {fmtDate(monday)}) · {done.length} of {members.length} done</p>
          {members.length === 0 && <p className="muted">No CVC members yet.</p>}
          {todo.map((c) => (
            <div key={c.id} className="row" style={{ cursor: "default" }}>
              <span className="grow"><b>{c.name}</b><span className="muted">{mobFmt(c.mobile)} · <button className="linkbtn" style={{ fontSize: 12 }} onClick={() => setForm({ id: c.id, name: c.name, weight: "", waist: "" })}>add weight/waist</button></span></span>
              <button className="chip" disabled={busy} onClick={() => markDone(c)}>✓ Checkup done</button>
            </div>
          ))}
          {done.map((c) => { const w = thisWeek[c.id]; return (
            <div key={c.id} className="row" style={{ cursor: "default" }}>
              <span className="grow"><b>{c.name}</b><span className="muted">✓ Checked{w.weight ? ` · ${w.weight} kg` : ""}{w.waist ? ` · ${w.waist} in` : ""}</span></span>
              {action(w)}
            </div>); })}
        </div>
        <div className="card">
          <p className="lbl">Earlier weeks</p>
          {results.data.filter((w) => w.week_start !== monday).length === 0 && <p className="muted">None yet.</p>}
          {results.data.filter((w) => w.week_start !== monday).slice(0, 20).map((w) => (
            <div key={w.id} className="row" style={{ cursor: "default" }}>
              <span className="grow"><b>{w.customer_name}</b><span className="muted">Week of {fmtDate(w.week_start)}{w.weight ? ` · ${w.weight} kg` : ""}{w.waist ? ` · ${w.waist} in` : ""}</span></span>
              {action(w, true)}
            </div>
          ))}
        </div>
      </div>
      {form && (
        <Sheet title={`Checkup · ${form.name}`} onClose={() => setForm(null)}>
          <form onSubmit={(e) => { e.preventDefault(); markDone({ id: form.id, name: form.name }, { weight: form.weight, waist: form.waist }); }} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <p className="muted" style={{ margin: 0 }}>Optional. Leave blank to just mark the checkup done.</p>
            <div className="btns"><Field label="Weight (kg)" id="ww" kind="decimal" range={[20, 300]} value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /><Field label="Waist (in)" id="wa" kind="decimal" range={[10, 250]} value={form.waist} onChange={(e) => setForm({ ...form, waist: e.target.value })} /></div>
            <div className="btns"><button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn" disabled={busy}>Mark checkup done</button></div>
          </form>
        </Sheet>
      )}
    </>
  );
}

export function CoachForm({ ctx, coach, onClose, onSaved, extra }) {
  const [f, setF] = useState(coach ? { ...coach, upline_name: coach.upline_name || "", upline_mobile: coach.upline_mobile || "", upline_herbalife_id: coach.upline_herbalife_id || "" }
    : { name: "", mobile: "", herbalife_id: "", upline_name: "", upline_mobile: "", upline_herbalife_id: "" });
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(e) {
    e.preventDefault();
    const r = await run(() => api(coach ? `coaches/${coach.id}` : "coaches", { method: coach ? "PATCH" : "POST", club: ctx.club, body: { ...f, club: ctx.club } }), coach ? "Coach saved." : `${f.name} added to the coach list.`);
    if (r) onSaved(r);
  }
  return (
    <Sheet title={coach ? "Edit coach" : "New coach"} onClose={onClose}>
      <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Field label="Coach name" id="kn" kind="name" value={f.name} onChange={set("name")} required />
        <div className="btns"><Field label="Mobile (10 digits)" id="km" kind="mobile" value={f.mobile} onChange={set("mobile")} required /><Field label="Herbalife ID" id="kh" kind="hlid" value={f.herbalife_id} onChange={set("herbalife_id")} required /></div>
        <p className="lbl" style={{ marginTop: 4 }}>Upline / sponsor</p>
        <Field label="Upline name" id="kun" kind="name" value={f.upline_name} onChange={set("upline_name")} required />
        <div className="btns"><Field label="Upline mobile" id="kum" kind="mobile" value={f.upline_mobile} onChange={set("upline_mobile")} required /><Field label="Upline Herbalife ID" id="kuh" kind="hlid" value={f.upline_herbalife_id} onChange={set("upline_herbalife_id")} required /></div>
        {extra}
        <div className="btns"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={busy}>Save</button></div>
      </form>
    </Sheet>
  );
}

export function Coaches({ ctx }) {
  const { data, error, reload } = useLoad("coaches", { club: ctx.club });
  const [form, setForm] = useState(null);
  const [run] = useAction();
  if (error) return <p className="err">{error}</p>;
  if (!data) return <Loading />;
  const canEdit = ctx.role !== "SUPERVISOR";
  async function toggle(c) {
    const r = await run(() => api(`coaches/${c.id}`, { method: "PATCH", club: ctx.club, body: { is_active: !c.is_active } }), c.is_active ? `${c.name} marked inactive.` : `${c.name} active again.`);
    if (r) reload();
  }
  return (
    <>
      {!canEdit && <div className="banner info">View only. The Club Owner adds and edits coaches.</div>}
      {data.length === 0 ? <Empty>No coaches yet.</Empty> : (
        <div className="tbl-wrap"><table style={{ minWidth: 620 }}><thead><tr><th>Coach</th><th>Mobile</th><th>Herbalife ID</th><th>Upline</th><th>Status</th>{canEdit && <th />}</tr></thead><tbody>
          {data.map((c) => (
            <tr key={c.id}><td><b>{c.name}</b></td><td>{c.mobile}</td><td>{c.herbalife_id || "—"}</td><td>{c.upline_name ? `${c.upline_name} · ${c.upline_herbalife_id}` : "—"}</td><td><span className={"tag" + (c.is_active ? "" : " grey")}>{c.is_active ? "Active" : "Inactive"}</span></td>
              {canEdit && <td style={{ whiteSpace: "nowrap" }}><button className="chip" onClick={() => setForm(c)}>Edit</button> <button className="chip" onClick={() => toggle(c)}>{c.is_active ? "Deactivate" : "Activate"}</button></td>}</tr>
          ))}
        </tbody></table></div>
      )}
      {canEdit && <button className="btn" onClick={() => setForm({})}>+ Add coach</button>}
      {form && <CoachForm ctx={ctx} coach={form.id ? form : null} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
    </>
  );
}

export function Tree({ ctx }) {
  const { data, error } = useLoad("referral-tree", { club: ctx.club });
  const [sel, setSel] = useState(0);
  if (error) return <p className="err">{error}</p>;
  if (!data) return <Loading />;
  if (data.length === 0) return <Empty>No referrals yet. Trees appear once friends visit with coupons.</Empty>;
  const t = data[Math.min(sel, data.length - 1)];
  const share = [`${t.root}'s referral network (${t.size} people, ${t.converted} converted)`, ...t.nodes.filter((n) => n.generation > 0).map((n) => `${"  ".repeat(n.generation - 1)}G${n.generation} ${n.name}, referred by ${n.parent} (${n.coupon})`)].join("\n");
  return (
    <>
      <div className="chips">{data.slice(0, 20).map((x, i) => <button key={x.root_id} className={"chip" + (i === sel ? " on" : "")} onClick={() => setSel(i)}>{x.root} · {x.size}</button>)}</div>
      <div className="split">
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{t.root}'s network</b><span className="tag gold">{t.size} people · {t.converted} converted</span></div>
          <p className="muted">Who referred whom, and the coupon each friend brought.</p>
          {t.nodes.map((n) => (
            <div key={n.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: `9px 0 9px ${n.generation * 20}px`, borderBottom: "1px solid #EFEBE2" }}>
              {n.generation > 0 && <span style={{ color: "#B9B1A0" }}>└</span>}
              <span className={"tag " + (n.generation === 0 ? "gold" : "")}>{n.generation === 0 ? "Root" : "G" + n.generation}</span>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 600, fontSize: 14 }}>{n.name}</b><br />
                <span className="muted" style={{ fontSize: 12 }}>{n.generation === 0 ? "Started the chain" : `Brought ${n.coupon} from ${n.parent}`}{n.cvc ? " · CVC" : n.trial_done ? " · trial done" : n.trial ? " · in trial" : n.day2 ? " · Day 2 done" : n.day1 ? " · Day 1 done" : ""}</span></span>
              {n.converted && <span className="tag">Converted</span>}
            </div>
          ))}
          <a className="btn" style={{ width: "100%", textDecoration: "none" }} href={"https://wa.me/?text=" + encodeURIComponent(share)} target="_blank" rel="noopener">Share tree on WhatsApp</a>
        </div>
        <div className="card">
          <p className="lbl">Network summary</p>
          <Kv k="Total in network" v={t.size} />
          {Object.entries(t.generations).map(([g, n]) => <Kv key={g} k={`Generation ${g}`} v={n} />)}
          <Kv k="Converted (Day 2, trial or CVC)" v={t.converted} /><Kv k="Deepest generation" v={t.depth ? "G" + t.depth : "—"} />
        </div>
      </div>
    </>
  );
}
