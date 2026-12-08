// Past records (Club Owner and Super Admin): correct the dates of Day 1 / Day 2 / trial days, and bring in coupons
// that were given out before the app (one by one, or many at once from Excel).
import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { Empty, Field, Icon, Loading, fmtDate, useAction, useLoad, useToast } from "../ui";
import { Pager } from "./V2";
import { ProgramTabs } from "./Club";

const todayIso = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const short = (iso) => (iso ? new Date(iso + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

export function Past({ ctx, arg }) {
  const [tab, setTab] = useState(arg === "coupons" ? "coupons" : "dates");
  if (ctx.role === "SUPERVISOR") return <div className="card"><p className="h2">Past records</p><p className="muted">Only the Club Owner or the Super Admin can enter past records.</p></div>;
  return (
    <>
      <ProgramTabs ctx={ctx} current="past" />
      <div className="seg" style={{ maxWidth: 460 }} role="tablist">
        <button role="tab" aria-selected={tab === "dates"} className={tab === "dates" ? "on" : ""} onClick={() => setTab("dates")}>Visit &amp; trial dates</button>
        <button role="tab" aria-selected={tab === "coupons"} className={tab === "coupons" ? "on" : ""} onClick={() => setTab("coupons")}>Bring in old coupons</button>
      </div>
      {tab === "dates" ? <Dates ctx={ctx} /> : <OldCoupons ctx={ctx} onDone={() => setTab("dates")} />}
    </>
  );
}

// ------------------------------------------------------------------------------------------- dates
function Dates({ ctx }) {
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [show, setShow] = useState("all");
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => { setPage(1); }, [dq, show]);
  const qs = `past/dates?show=${show}&page=${page}${dq ? "&q=" + encodeURIComponent(dq) : ""}`;
  const { data, error, reload, setData } = useLoad(qs, { club: ctx.club });
  const put = (row) => setData((d) => ({ ...d, results: d.results.map((x) => (x.id === row.id ? row : x)) }));
  return (
    <>
      <p className="muted" style={{ margin: 0, maxWidth: 760 }}>Type or correct the day each customer came for their complimentary Day 1 and Day 2, and their 3-day trial. Use it for visits that happened before the app, or a day that was marked late. Dates can't be in the future.</p>
      <section className="fbar">
        <div className="top2">
          <label className="sinp" htmlFor="pq"><Icon name="search" size={18} /><input id="pq" placeholder="Search name or mobile" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></label>
        </div>
        <div className="fchips" role="group" aria-label="Show">
          {[["all", "Everyone"], ["coupon", "Came on a coupon"], ["referrers", "Referred friends"], ["visits", "Complimentary visits"], ["trials", "Trials"], ["missing", "Days not filled in"]].map(([k, l]) => (
            <button key={k} className={"chip" + (show === k ? " on" : "")} onClick={() => setShow(k)}>{l}</button>))}
        </div>
      </section>
      {error ? <p className="err">{error}</p> : !data ? <Loading /> : !data.results.length ? <Empty>{dq ? `Nobody matches "${dq}".` : "No customers here yet."}</Empty> : <>
        <div className="past-grid">{data.results.map((r) => <DateCard key={r.id + ":" + JSON.stringify(r)} ctx={ctx} r={r} onSaved={put} onError={reload} />)}</div>
        <Pager data={data} page={page} setPage={setPage} size="25" setSize={() => {}} sizes={[25]} />
      </>}
    </>
  );
}

// "2026-11-27" -> "2026-11-28"
function nextDay(iso) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function DateCard({ ctx, r, onSaved }) {
  const start = useMemo(() => ({
    joined: r.joined || "", d1: r.visit?.d1 || "", d2: r.visit?.d2 || "",
    trial_start: r.trial?.start || "", t1: r.trial?.d1 || "", t2: r.trial?.d2 || "", t3: r.trial?.d3 || "",
  }), [r]);
  const [f, setF] = useState(start);
  const [openTrial, setOpenTrial] = useState(!!r.trial);
  const [run, busy] = useAction();
  const max = todayIso();
  const changed = Object.keys(f).filter((k) => f[k] !== start[k]);
  const set = (k) => (e) => {
    const v = e.target.value;
    // Joined the club fills the complimentary Day 1 (same day) and Day 2 (next day); both stay editable.
    if (k === "joined" && v && r.visit) {
      const next = nextDay(v);
      setF({ ...f, joined: v, d1: v, d2: next <= max ? next : "" });
    } else setF({ ...f, [k]: v });
  };
  // quick checks before saving (the server checks again)
  let warn = "";
  if (f.d2 && !f.d1) warn = "Day 2 needs a Day 1 date.";
  else if (f.d1 && f.d2 && f.d2 <= f.d1) warn = "Day 2 must be on a later date than Day 1.";
  else if ((f.t1 || f.t2 || f.t3) && !f.trial_start) warn = "Enter the trial start date.";
  else if ((f.t2 && !f.t1) || (f.t3 && !f.t2)) warn = "Fill trial days in order: Day 1, then Day 2, then Day 3.";
  else if ([f.t1, f.t2, f.t3].filter(Boolean).some((x, i, a) => i && x <= a[i - 1])) warn = "Each trial day must be on a later date than the one before.";
  else if (f.t1 && f.trial_start && f.t1 < f.trial_start) warn = "Trial Day 1 can't be before the trial start date.";
  else if (f.t1 && (f.d2 || f.d1) && f.t1 <= (f.d2 || f.d1) && ["t1", "d1", "d2"].some((k) => f[k] !== start[k])) warn = `Trial Day 1 must be after the complimentary visit (${short(f.d2 || f.d1)}).`;
  async function save() {
    const body = Object.fromEntries(changed.map((k) => [k, f[k]]));
    const x = await run(() => api(`past/dates/${r.id}`, { method: "POST", body, club: ctx.club }), (y) => y.message);
    if (x) onSaved(x);
  }
  const D = (k, label, extra = {}) => (
    <label className="f pd" htmlFor={`${k}-${r.id}`}>{label}
      <input className={"inp" + (f[k] ? " has" : "") + (f[k] !== start[k] ? " chg" : "")} id={`${k}-${r.id}`} type="date" value={f[k]} max={max} onChange={set(k)} {...extra} />
    </label>);
  const locked = r.trial?.locked;
  return (
    <div className={"card past" + (changed.length ? " dirty" : "")}>
      <div className="past-h">
        <button className="linkbtn" style={{ padding: 0, textAlign: "left" }} onClick={() => ctx.go("customer", r.id)}><b>{r.name}</b></button>
        <span className="muted num">{r.mobile.replace(/(\d{5})(\d{5})/, "$1 $2")}</span>
        {r.cvc_start && <span className="pill good">CVC since {short(r.cvc_start)}</span>}
      </div>
      {(r.visit?.coupon || r.referred > 0 || r.coupons_given > 0) && (
        <div className="past-tags">
          {r.visit?.coupon && <span className="cpn-tag" style={{ "--bc": r.visit.color || "#B48A2C" }}><Icon name="coupon" size={14} /><span>Came on coupon <b>{r.visit.coupon}</b>{r.visit.by ? <> · from {r.visit.by}</> : null}</span></span>}
          {r.referred > 0 ? <span className="ref-tag"><Icon name="ref" size={14} /><span>Referred {r.referred} friend{r.referred > 1 ? "s" : ""}</span></span>
            : r.coupons_given > 0 ? <span className="pill grey">Gave {r.coupons_given} coupon{r.coupons_given > 1 ? "s" : ""}, no friend yet</span> : null}
        </div>
      )}
      <div className="pd-row">{D("joined", "Joined the club")}{r.visit && <p className="muted sm pd-hint">Picking this date fills Day 1 (same day) and Day 2 (next day). You can still change them.</p>}</div>
      <div className="past-sec">
        <p className="lbl">{r.visit ? (r.visit.complimentary ? "Complimentary visit (referred, no coupon)" : <>Complimentary visit · <span className="cpn-num" style={{ "--bc": r.visit.color || "#B48A2C" }}>{r.visit.coupon}</span></>) : "Complimentary visit"}</p>
        {r.visit ? <>
          {r.visit.issued && <p className="muted sm" style={{ margin: 0 }}>Coupon given on {short(r.visit.issued)}</p>}
          <div className="pd-row">{D("d1", "Day 1")}{D("d2", "Day 2")}</div>
        </> : <p className="muted sm" style={{ margin: 0 }}>Not a referred friend. If they came with someone's coupon before the app, add it in “Bring in old coupons”.</p>}
      </div>
      <div className="past-sec">
        <p className="lbl">3-day trial{locked ? " · locked by CVC" : ""}</p>
        {openTrial ? <div className="pd-row four">
          {D("trial_start", "Started")}{D("t1", "Day 1")}{D("t2", "Day 2")}{D("t3", "Day 3")}
        </div> : <button className="linkbtn" style={{ alignSelf: "flex-start", padding: 0 }} onClick={() => setOpenTrial(true)}>+ Add trial dates</button>}
      </div>
      {warn && changed.length > 0 && <div className="banner bad">{warn}</div>}
      {changed.length > 0 && (
        <div className="btns"><button className="btn ghost sm" onClick={() => setF(start)}>Cancel</button><button className="btn sm" disabled={busy || !!warn} onClick={save}>Save dates</button></div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------------------- old coupons
const blankCoupon = (keep = {}) => ({ number: "", batch: "", purpose: keep.purpose || "TRIAL", issued_on: keep.issued_on || "", holder_name: "", holder_mobile: "",
  friend: false, friend_name: "", friend_mobile: "", day1: "", day2: "" });

function OldCoupons({ ctx }) {
  const al = useLoad("allocations", { club: ctx.club });
  const [f, setF] = useState(blankCoupon());
  const [added, setAdded] = useState([]);
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const batches = useMemo(() => {
    const m = new Map();
    (al.data || []).filter((a) => !ctx.club || String(a.club_id) === String(ctx.club)).forEach((a) => m.set(a.batch, a));
    return [...m.values()];
  }, [al.data, ctx.club]);
  const ranges = (al.data || []).filter((a) => !ctx.club || String(a.club_id) === String(ctx.club));
  const n = parseInt(f.number, 10);
  const inRange = ranges.filter((a) => n >= a.start && n <= a.end);
  const max = todayIso();
  let warn = "";
  if (f.number && !inRange.length && ranges.length) warn = `#${f.number} isn't in this club's ranges (${ranges.map((a) => `${a.batch} #${a.start}–#${a.end}`).join(", ")}).`;
  else if (f.friend && f.day2 && !f.day1) warn = "Day 2 needs a Day 1 date.";
  else if (f.friend && f.day1 && f.issued_on && f.day1 < f.issued_on) warn = "The friend's Day 1 can't be before the coupon was given.";
  else if (f.friend && f.day1 && f.day2 && f.day2 <= f.day1) warn = "Day 2 must be on a later date than Day 1.";
  async function save(e) {
    e.preventDefault();
    const body = { ...f, batch: f.batch || (inRange.length === 1 ? inRange[0].batch : "") };
    if (!f.friend) Object.assign(body, { friend_name: "", friend_mobile: "", day1: "", day2: "" });
    const x = await run(() => api("past/coupon", { method: "POST", body, club: ctx.club }), (y) => y.message);
    if (x) { setAdded((a) => [x.message, ...a].slice(0, 20)); setF(blankCoupon(f)); document.getElementById("on")?.focus(); }
  }
  return (
    <div className="split">
      <form className="card" onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <p className="h2" style={{ margin: 0 }}>Add one coupon</p>
        <p className="muted" style={{ margin: 0 }}>A coupon that was given out before the app. It's saved with the dates you enter, as if it was done in the app.</p>
        <div className="btns">
          <Field label="Coupon number" id="on" kind="number" value={f.number} onChange={set("number")} required placeholder="e.g. 3301" />
          {inRange.length > 1 || (batches.length > 1 && !inRange.length) ? (
            <Field label="Batch" id="ob" as="select" value={f.batch} onChange={set("batch")} required>
              <option value="">Choose…</option>{(inRange.length ? inRange : batches).map((a) => <option key={a.batch} value={a.batch}>{a.batch}</option>)}
            </Field>) : <Field label="Given on" id="oi" type="date" value={f.issued_on} max={max} onChange={set("issued_on")} required />}
        </div>
        {(inRange.length > 1 || (batches.length > 1 && !inRange.length)) && <Field label="Given on" id="oi" type="date" value={f.issued_on} max={max} onChange={set("issued_on")} required />}
        <div className="f">Coupon for
          <div className="seg-h" role="radiogroup" aria-label="Coupon for">
            {[["TRIAL", "3 Days Trial"], ["CVC", "CVC Membership"], ["WEEKLY", "Weekly Results"]].map(([k, l]) => (
              <label key={k} className={f.purpose === k ? "on" : ""}><input type="radio" name="opurpose" value={k} checked={f.purpose === k} onChange={() => setF({ ...f, purpose: k })} />{l}</label>))}
          </div>
          <span className="fhint">{f.purpose === "TRIAL" ? "Starts their trial on that date if they don't have one." : f.purpose === "CVC" ? "Marks them a CVC member from that date if they aren't one yet." : "Recorded as their Best Results award for that week (marks them CVC if needed)."}</span>
        </div>
        <p className="lbl" style={{ margin: "4px 0 0" }}>Given to</p>
        <div className="btns">
          <Field label="Mobile" id="ohm" kind="mobile" value={f.holder_mobile} onChange={set("holder_mobile")} required />
          <Field label="Name (if new)" id="ohn" kind="name" value={f.holder_name} onChange={set("holder_name")} />
        </div>
        <label className="g-check" style={{ margin: "4px 0" }}><input type="checkbox" checked={f.friend} onChange={(e) => setF({ ...f, friend: e.target.checked })} />A friend came with this coupon</label>
        {f.friend && <>
          <div className="btns">
            <Field label="Friend's mobile" id="ofm" kind="mobile" value={f.friend_mobile} onChange={set("friend_mobile")} required />
            <Field label="Friend's name (if new)" id="ofn" kind="name" value={f.friend_name} onChange={set("friend_name")} />
          </div>
          <div className="btns">
            <Field label="Day 1 on" id="od1" type="date" value={f.day1} min={f.issued_on || undefined} max={max} onChange={set("day1")} />
            <Field label="Day 2 on" id="od2" type="date" value={f.day2} min={f.day1 || undefined} max={max} onChange={set("day2")} />
          </div>
        </>}
        {warn && <div className="banner bad">{warn}</div>}
        <button className="btn" disabled={busy || !!warn}>Add coupon</button>
        {added.length > 0 && <div className="past-added">{added.map((m, i) => <p key={i}><Icon name="check" size={14} /> {m}</p>)}</div>}
      </form>
      <ExcelBox ctx={ctx} />
    </div>
  );
}

function ExcelBox({ ctx }) {
  const [file, setFile] = useState(null);
  const [check, setCheck] = useState(null);
  const [run, busy] = useAction();
  const toast = useToast();
  async function template() {
    const res = await run(() => api("past/template", { raw: true, club: ctx.club }));
    if (!res) return;
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a"); a.href = url; a.download = "old-coupons-template.xlsx"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  async function send(commit) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("commit", commit ? "1" : "0");
    const r = await run(() => api("past/import", { method: "POST", body: fd, club: ctx.club }));
    if (!r) return;
    if (r.created) { toast(`${r.count} old coupons brought in.`); setCheck({ ...r, done: true }); setFile(null); }
    else setCheck(r);
  }
  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10, alignSelf: "start" }}>
      <p className="h2" style={{ margin: 0 }}>Many at once (Excel)</p>
      <ol className="ios-steps">
        <li><span className="n">1</span><span>Download the template. One row per coupon: number, what it was for, the date given, who got it, and the friend's Day 1 / Day 2 if a friend came.</span></li>
        <li><span className="n">2</span><span>Upload it. The app checks every row first and brings nothing in until all rows are fine.</span></li>
      </ol>
      <button className="btn ghost" onClick={template} disabled={busy}><Icon name="download" size={16} /> Download template</button>
      <label className="f" htmlFor="pf">Excel file
        <input id="pf" className="inp" type="file" accept=".xlsx" onChange={(e) => { setFile(e.target.files[0] || null); setCheck(null); }} />
      </label>
      <button className="btn" disabled={!file || busy} onClick={() => send(false)}>Check the file</button>
      {check && (check.done ? <div className="banner ok">{check.count} coupons brought in. You'll find them on the customers' pages and in Referrals.</div>
        : check.ok ? <>
          <div className="banner ok">All {check.rows} rows look fine.</div>
          {check.preview?.length > 0 && <div className="past-added">{check.preview.map((m, i) => <p key={i}>{m}</p>)}{check.count > check.preview.length && <p className="muted">…and {check.count - check.preview.length} more.</p>}</div>}
          <button className="btn" disabled={busy} onClick={() => send(true)}>Bring in {check.rows} coupons</button>
        </> : <>
          <div className="banner bad">Fix these rows in the file and upload it again. Nothing was brought in.</div>
          <div className="past-err">{check.errors.map((e, i) => <p key={i}>{e}</p>)}{check.more_errors > 0 && <p>…and {check.more_errors} more.</p>}</div>
        </>)}
    </div>
  );
}
