import { useEffect, useState } from "react";
import { api } from "../api";
import { copyText, Empty, Field, fmtDate, Icon, Kv, Loading, Sheet, useAction, useLoad, useToast } from "../ui";
import { Applied, IssueFlow, Pager, SortTh } from "./V2";

export const greet = () => { const h = new Date().getHours(); return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"; };

// ---------------- clubs ----------------
const CLUB_COLORS = ["#0F5B48", "#2F6FA3", "#B48A2C", "#8A4FA0", "#C0583A", "#2F8F8A", "#5A6B2F", "#B04A6E"];
const clubColor = (c) => (c.is_active ? CLUB_COLORS[c.id % CLUB_COLORS.length] : "#9A8F86");
const stockLevel = (n) => (n <= 0 ? "bad" : n < 20 ? "low" : "ok");
function lsGet(k, d) { try { return localStorage.getItem(k) || d; } catch { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { /* storage off */ } }

export function Clubs({ ctx }) {
  const { data, error, reload } = useLoad("clubs");
  const [q, setQ] = useState("");
  const [show, setShow] = useState("all");
  const [view, setViewS] = useState(() => lsGet("clubsView", "grid"));
  const setView = (v) => { setViewS(v); lsSet("clubsView", v); };
  const [adding, setAdding] = useState(false);
  const [login, setLogin] = useState(null);
  if (error) return <p className="err">{error}</p>;
  if (!data) return <Loading />;
  const n = { all: data.length, active: data.filter((c) => c.is_active).length, disabled: data.filter((c) => !c.is_active).length };
  const list = data.filter((c) => (show === "all" || (show === "active") === c.is_active)
    && (!q || (c.name + c.city + (c.owner || "") + (c.admin_owner_name || "")).toLowerCase().includes(q.toLowerCase())));
  const owner = (c) => (c.admin_owner ? c.admin_owner_name + " (Super Admin)" : c.owner || "Not set");
  return (
    <>
      <div className="head"><div><p className="eyebrow">Admin console</p><h1 className="pg">Nutrition clubs</h1></div>
        <div className="rowflex" data-tour="club-actions"><button className="btn ghost" style={{ width: "auto" }} onClick={() => ctx.go("import")}>Import from Excel</button><button className="btn" style={{ width: "auto" }} onClick={() => setAdding(true)}>+ New club</button></div></div>
      <div className="cl-bar">
        <label className="sinp" htmlFor="clubSearch"><Icon name="search" size={18} /><input id="clubSearch" placeholder="Search clubs, cities or owners" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="chips">
          {[["all", "All"], ["active", "Active"], ["disabled", "Disabled"]].map(([k, l]) => (k === "disabled" && !n.disabled ? null :
            <button key={k} className={"chip" + (show === k ? " on" : "")} onClick={() => setShow(k)}>{l} <span className="n">{n[k]}</span></button>))}
        </div>
        <div className="cl-views" role="group" aria-label="View">
          <button className={view === "grid" ? "on" : ""} onClick={() => setView("grid")} title="Grid view" aria-label="Grid view"><Icon name="grid" size={17} /></button>
          <button className={view === "list" ? "on" : ""} onClick={() => setView("list")} title="List view" aria-label="List view"><Icon name="rows" size={17} /></button>
        </div>
      </div>
      {view === "grid" ? (
        <div className="cl-grid">
          {list.map((c) => (
            <button key={c.id} className={"cl-card" + (c.is_active ? "" : " off")} style={{ "--cc": clubColor(c) }} onClick={() => ctx.go("club", c.id)}>
              <div className="cl-top">
                <span className="cl-av">{c.name.charAt(0)}</span>
                <span className="cl-nm"><b>{c.name}</b><span className="muted">{c.city || "—"}</span></span>
                {c.is_active ? <Icon name="chev" size={18} /> : <span className="tag red">Disabled</span>}
              </div>
              <div className="cl-own"><span className="muted">Club Owner · Head coach</span><b>{owner(c)}</b></div>
              <div className="cl-stats">
                <span className={"cl-st stock " + stockLevel(c.stock)}><b>{c.stock}</b><i>In stock</i></span>
                <span className="cl-st"><b>{c.coaches}</b><i>Coaches</i></span>
                <span className="cl-st"><b>{c.issued}</b><i>Issued</i></span>
                <span className="cl-st"><b>{c.cvc}</b><i>CVC</i></span>
              </div>
            </button>
          ))}
        </div>
      ) : list.length > 0 && (
        <div className="card tw cl-list">
          <table>
            <thead><tr><th>Club</th><th>Club Owner · Head coach</th><th className="r">Coaches</th><th className="r">In stock</th><th className="r">Issued</th><th className="r">Trials</th><th className="r">CVC</th><th>Status</th></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className={"click" + (c.is_active ? "" : " rowoff")} style={{ "--cc": clubColor(c) }} onClick={() => ctx.go("club", c.id)}>
                  <td><span className="cl-row"><span className="cl-av sm">{c.name.charAt(0)}</span><span><b>{c.name}</b><br /><span className="muted">{c.city || "—"}</span></span></span></td>
                  <td>{owner(c)}</td>
                  <td className="r num">{c.coaches}</td>
                  <td className="r"><span className={"cl-pill " + stockLevel(c.stock)}>{c.stock}</span></td>
                  <td className="r num">{c.issued}</td><td className="r num">{c.trials}</td><td className="r num">{c.cvc}</td>
                  <td>{c.is_active ? <span className="tag">Active</span> : <span className="tag red">Disabled</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.length === 0 && <Empty>{data.length ? "No club matches your search." : "No clubs yet. Add your first club."}</Empty>}
      {adding && <ClubForm onClose={() => setAdding(false)} onSaved={(r) => { setAdding(false); reload(); ctx.refreshClubs(); api("auth/me").then(ctx.setUser).catch(() => {}); if (r.login) setLogin(r.login); }} />}
      {login && <LoginCreated login={login} onClose={() => setLogin(null)} />}
    </>
  );
}

function ClubForm({ club, onClose, onSaved }) {
  const isNew = !club;
  const [f, setF] = useState(club ? { name: club.name, city: club.city || "", address: club.address || "", pincode: club.pincode || "" } : { name: "", city: "", address: "", pincode: "" });
  const [mode, setMode] = useState("new");
  const [o, setO] = useState({ first_name: "", last_name: "", mobile: "", herbalife_id: "", username: "", upline_name: "", upline_mobile: "", upline_herbalife_id: "" });
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const seto = (k) => (e) => setO({ ...o, [k]: e.target.value });
  async function save(e) {
    e.preventDefault();
    const body = isNew ? { ...f, owner: mode === "me" ? { mode } : { mode, ...o } } : f;
    const r = await run(() => api(isNew ? "clubs" : `clubs/${club.id}`, { method: isNew ? "POST" : "PATCH", body }), isNew ? "Club created." : "Club details saved.");
    if (r) onSaved(r);
  }
  return (
    <Sheet title={isNew ? "New club" : `Edit ${club.name}`} onClose={onClose}>
      <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: "74vh", overflowY: "auto" }}>
        <p className="lbl">Club</p>
        <Field label="Club name" id="cn" value={f.name} onChange={set("name")} required />
        <div className="btns"><Field label="City" id="cc" value={f.city} onChange={set("city")} /><Field label="Pincode" id="cp" kind="pin" value={f.pincode} onChange={set("pincode")} /></div>
        <Field label="Address / landmark" id="ca" value={f.address} onChange={set("address")} />
        {isNew && <>
          <p className="lbl" style={{ marginTop: 6 }}>Who runs it?</p>
          <div className="pick">
            <button type="button" className={mode === "new" ? "on" : ""} onClick={() => setMode("new")}><span className="t"><b>A Club Owner</b><i>Creates their login now. They are also the club's Head coach.</i></span></button>
            <button type="button" className={mode === "me" ? "on" : ""} onClick={() => setMode("me")}><span className="t"><b>I run it myself</b><i>Use your Super Admin login. You become the Head coach.</i></span></button>
          </div>
          {mode === "new" && <>
            <div className="btns"><Field label="Owner's first name" id="of" kind="name" value={o.first_name} onChange={seto("first_name")} required /><Field label="Last name" id="ol" kind="name" value={o.last_name} onChange={seto("last_name")} /></div>
            <div className="btns"><Field label="Mobile (10 digits)" id="om" kind="mobile" value={o.mobile} onChange={seto("mobile")} required /><Field label="Herbalife ID" id="oh" kind="hlid" value={o.herbalife_id} onChange={seto("herbalife_id")} required /></div>
            <Field label="Username (optional: the Herbalife ID is used)" id="ou" value={o.username} onChange={seto("username")} autoCapitalize="none" />
            <p className="lbl" style={{ marginTop: 4 }}>Owner's upline / sponsor</p>
            <Field label="Name" id="oun" kind="name" value={o.upline_name} onChange={seto("upline_name")} required />
            <div className="btns"><Field label="Mobile" id="oum" kind="mobile" value={o.upline_mobile} onChange={seto("upline_mobile")} required /><Field label="Herbalife ID" id="ouh" kind="hlid" value={o.upline_herbalife_id} onChange={seto("upline_herbalife_id")} required /></div>
          </>}
        </>}
        <div className="btns"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={busy}>{isNew ? "Create club" : "Save"}</button></div>
      </form>
    </Sheet>
  );
}

function LoginCreated({ login, onClose }) {
  const toast = useToast();
  return (
    <Sheet title={`Login for ${login.user.name}`} onClose={onClose}>
      <p className="muted">Shown only now. They set their own password at first login.</p>
      <div className="pwd">{login.password}</div>
      <div className="msg">{login.message}</div>
      <div className="btns"><button className="btn ghost" onClick={() => copyText(login.password, toast)}>Copy password</button><button className="btn" onClick={() => copyText(login.message, toast)}>Copy WhatsApp message</button></div>
      <a className="btn gold" style={{ textDecoration: "none" }} href={`https://wa.me/91${login.user.mobile}?text=${encodeURIComponent(login.message)}`} target="_blank" rel="noopener">Send on WhatsApp</a>
      <button className="linkbtn" onClick={onClose}>Done</button>
    </Sheet>
  );
}

export function ClubDetail({ ctx, arg }) {
  const { data, error, reload } = useLoad(`clubs/${arg}`);
  const [run, busy] = useAction();
  const [editing, setEditing] = useState(false);
  const [staffForm, setStaffForm] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [newPw, setNewPw] = useState(null);
  const [resetPwd, setResetPwd] = useState(null);
  const [removing, setRemoving] = useState(null);
  const toast = useToast();
  if (error) return <p className="err">{error}</p>;
  if (!data) return <Loading />;
  const c = data;
  const roles = { OWNER: c.staff.find((s) => s.role === "OWNER" && s.is_active), SUPERVISOR: c.staff.find((s) => s.role === "SUPERVISOR" && s.is_active) };

  async function toggle() {
    setConfirm(false);
    const r = await run(() => api(`clubs/${c.id}/toggle`, { method: "POST" }), (x) => x.is_active ? `${c.name} enabled again.` : `${c.name} disabled. Its staff are logged out and new entries are blocked.`);
    if (r) { reload(); ctx.refreshClubs(); }
  }
  async function resetPw(u) {
    const r = await run(() => api(`users/${u.id}/reset`, { method: "POST" }));
    if (r) setResetPwd({ ...r, name: u.name });
  }
  async function runIt(on) {
    const r = await run(() => api(`clubs/${c.id}`, { method: "PATCH", body: { admin_owner: on ? ctx.user.id : null } }),
      on ? `You now run ${c.name}. Switch to it from the header.` : `${c.name} is no longer marked as your club.`);
    if (r) { reload(); ctx.refreshClubs(); api("auth/me").then(ctx.setUser).catch(() => {}); }
  }
  async function removeStaff(u) {
    const r = await run(() => api(`users/${u.id}`, { method: "DELETE" }), (x) => x.message || "Account deleted.");
    if (r) reload();
  }

  return (
    <>
      {!c.is_active && <div className="banner bad">This club is disabled. Its staff can't log in, nothing new can be recorded and it can't get coupons. Its history is kept.</div>}
      <div className="split">
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><p className="h2">{c.name}</p><button className="chip" onClick={() => setEditing(true)}>Edit</button></div>
          <p className="muted">{[c.address, c.city, c.state, c.pincode].filter(Boolean).join(", ")}</p>
          <Kv k="Wellness coaches" v={c.coaches} /><Kv k="Coupons in stock" v={c.stock} />
          <p className="lbl" style={{ marginTop: 6 }}>Coupon ranges given to this club</p>
          {c.allocations.length ? c.allocations.map((a, i) => <Kv key={i} k={a.batch} v={`#${a.start} – #${a.end}`} />) : <p className="muted">None yet.</p>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="kpis" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
            <div className="kpi"><b>{c.issued}</b><span>Issued</span></div><div className="kpi"><b>{c.d2}</b><span>Fully redeemed</span></div>
            <div className="kpi"><b>{c.trials}</b><span>Trials</span></div><div className="kpi"><b>{c.cvc}</b><span>CVC</span></div>
          </div>
          <div className="card">
            <p className="lbl">Club Owner · Head coach</p>
            {c.admin_owner ? (
              <div className="row" style={{ cursor: "default" }}><span className="grow"><b>{c.admin_owner_name}{c.admin_owner === ctx.user.id ? " (you)" : ""}</b><span className="muted">Super Admin running this club. Also its Head coach.</span></span></div>
            ) : roles.OWNER ? (
              <div className="row" style={{ cursor: "default" }}>
                <span className="grow"><b>{roles.OWNER.name}</b><span className="muted">{roles.OWNER.username} · {roles.OWNER.mobile}{roles.OWNER.herbalife_id ? " · " + roles.OWNER.herbalife_id : ""}{roles.OWNER.upline_name ? " · upline " + roles.OWNER.upline_name : ""}</span></span>
                <button className="chip" onClick={() => resetPw(roles.OWNER)} disabled={busy}>Reset password</button>
              </div>
            ) : <p className="muted">No Club Owner yet.</p>}
            <button className="btn ghost" onClick={() => setStaffForm("OWNER")}>{c.admin_owner || roles.OWNER ? "Change Club Owner" : "Set the Club Owner"}</button>
            {roles.SUPERVISOR && <div className="row" style={{ cursor: "default" }}><span className="grow"><b>{roles.SUPERVISOR.name}</b><span className="muted">Supervisor (older login)</span></span><button className="chip" onClick={() => removeStaff(roles.SUPERVISOR)} disabled={busy}>Remove</button></div>}
          </div>
          <button className="btn" onClick={() => ctx.switchWs(String(c.id))}>Open {c.name} workspace</button>
          {c.is_active ? <button className="btn danger" onClick={() => setConfirm(true)} disabled={busy}>Disable this club</button>
            : <button className="btn" onClick={toggle} disabled={busy}>Enable this club</button>}
        </div>
      </div>
      {confirm && (
        <Sheet title={`Disable ${c.name}?`} onClose={() => setConfirm(false)}>
          <p style={{ margin: 0 }}>While it's disabled:</p>
          <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            <li>Its Club Owner and staff are logged out and can't log in.</li>
            <li>No coupons, visits, trials or customers can be recorded there.</li>
            <li>It can't be allocated new coupons, and its ranges can't be widened.</li>
          </ul>
          <p className="muted" style={{ margin: 0 }}>Nothing is deleted. Coupons it already holds stay with it, and you can enable it again any time.</p>
          <div className="btns"><button className="btn ghost" onClick={() => setConfirm(false)}>Cancel</button><button className="btn danger" disabled={busy} onClick={toggle}>Disable club</button></div>
        </Sheet>
      )}
      {editing && <ClubForm club={c} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); ctx.refreshClubs(); }} />}
      {staffForm && <StaffForm ctx={ctx} club={c} replace={!!(c.admin_owner || roles.OWNER)} onClose={() => setStaffForm(null)}
        onSaved={(r) => { setStaffForm(null); reload(); ctx.refreshClubs(); api("auth/me").then(ctx.setUser).catch(() => {}); if (r && r.password) setNewPw(r); }} />}
      {removing && (
        <Sheet title={`Remove ${removing.name}?`} onClose={() => setRemoving(null)}>
          <p style={{ margin: 0 }}>{c.name} will have no Club Owner login until you add a new one. Nobody but you can then record coupons or visits there.</p>
          <div className="btns"><button className="btn ghost" onClick={() => setRemoving(null)}>Cancel</button><button className="btn danger" disabled={busy} onClick={() => { const u = removing; setRemoving(null); removeStaff(u); }}>Remove Club Owner</button></div>
        </Sheet>
      )}
      {resetPwd && (
        <Sheet title={`New temporary password · ${resetPwd.name}`} onClose={() => setResetPwd(null)}>
          <p className="muted">Shown only now. Their old password and sessions stop working.</p>
          <div className="pwd">{resetPwd.password}</div>
          <div className="msg">{resetPwd.message}</div>
          <div className="btns"><button className="btn ghost" onClick={() => copyText(resetPwd.password, toast)}>Copy password</button><button className="btn" onClick={() => copyText(resetPwd.message, toast)}>Copy WhatsApp message</button></div>
          <button className="linkbtn" onClick={() => setResetPwd(null)}>Done</button>
        </Sheet>
      )}
      {newPw && <LoginCreated login={newPw} onClose={() => setNewPw(null)} />}
    </>
  );
}

function StaffForm({ ctx, club, replace, onClose, onSaved }) {
  const [mode, setMode] = useState("new");
  const [f, setF] = useState({ first_name: "", last_name: "", username: "", mobile: "", herbalife_id: "", upline_name: "", upline_mobile: "", upline_herbalife_id: "" });
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(e) {
    e.preventDefault();
    let r;
    if (mode === "me") {
      if (replace && club.staff.some((s) => s.role === "OWNER" && s.is_active)) {
        const cur = club.staff.find((s) => s.role === "OWNER" && s.is_active);
        r = await run(() => api(`users/${cur.id}`, { method: "PATCH", body: { is_active: false } }));
        if (!r) return;
      }
      r = await run(() => api(`clubs/${club.id}`, { method: "PATCH", body: { admin_owner: ctx.user.id } }), `You now run ${club.name}.`);
    } else {
      r = await run(() => api("users", { method: "POST", body: { ...f, role: "OWNER", club: club.id, replace } }), "Club Owner changed.");
    }
    if (r) onSaved(r);
  }
  return (
    <Sheet title={`${replace ? "Change" : "Set"} the Club Owner · ${club.name}`} onClose={onClose}>
      <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: "74vh", overflowY: "auto" }}>
        {replace && <div className="banner warn" style={{ cursor: "default" }}>The current Owner's login stops working. Everything they recorded stays.</div>}
        <div className="pick">
          <button type="button" className={mode === "new" ? "on" : ""} onClick={() => setMode("new")}><span className="t"><b>A new Club Owner</b><i>Creates their login with a temporary password</i></span></button>
          {club.admin_owner !== ctx.user.id && <button type="button" className={mode === "me" ? "on" : ""} onClick={() => setMode("me")}><span className="t"><b>I'll run it myself</b><i>With your Super Admin login</i></span></button>}
        </div>
        {mode === "new" && <>
          <div className="btns"><Field label="First name" id="sf" kind="name" value={f.first_name} onChange={set("first_name")} required /><Field label="Last name" id="sl" kind="name" value={f.last_name} onChange={set("last_name")} /></div>
          <div className="btns"><Field label="Mobile (10 digits)" id="sm" kind="mobile" value={f.mobile} onChange={set("mobile")} required /><Field label="Herbalife ID" id="sh" kind="hlid" value={f.herbalife_id} onChange={set("herbalife_id")} required /></div>
          <Field label="Username (optional: the Herbalife ID is used)" id="su" value={f.username} onChange={set("username")} autoCapitalize="none" />
          <p className="lbl" style={{ marginTop: 4 }}>Upline / sponsor</p>
          <Field label="Name" id="un" kind="name" value={f.upline_name} onChange={set("upline_name")} required />
          <div className="btns"><Field label="Mobile" id="um" kind="mobile" value={f.upline_mobile} onChange={set("upline_mobile")} required /><Field label="Herbalife ID" id="uh" kind="hlid" value={f.upline_herbalife_id} onChange={set("upline_herbalife_id")} required /></div>
        </>}
        <div className="btns"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={busy}>Save</button></div>
      </form>
    </Sheet>
  );
}

// ---------------- coupons ----------------
export function Coupons({ ctx }) {
  const [tab, setTab] = useState("ranges");
  const [init, setInit] = useState({});
  const [k, setK] = useState(0);
  const see = (f) => { setInit(f); setK((x) => x + 1); setTab("numbers"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  return (
    <>
      <div className="seg" style={{ maxWidth: 420 }} role="tablist">
        <button role="tab" aria-selected={tab === "ranges"} className={tab === "ranges" ? "on" : ""} onClick={() => setTab("ranges")}>Batches &amp; ranges</button>
        <button role="tab" data-tour="coupon-numbers" aria-selected={tab === "numbers"} className={tab === "numbers" ? "on" : ""} onClick={() => see({})}>Coupon numbers</button>
      </div>
      {tab === "ranges" ? <BatchesAndRanges ctx={ctx} see={see} /> : <CouponNumbers key={k} ctx={ctx} init={init} />}
    </>
  );
}

const ds = (x) => (x ? new Date(x.length > 10 ? x : x + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—");
const CSTATUS_PILL = { "Not allotted": "grey", "In stock": "grey", Waiting: "gold", "Friend registered": "warn", "Day 1 done": "warn", "Day 2 done": "good", Expired: "bad", Paused: "grey", Deactivated: "bad" };
export const BATCH_COLORS = ["#B48A2C", "#2F7D6D", "#6B5CA5", "#B5543A", "#2D6A9F", "#7A7F2A", "#B23A6B", "#3A8F3F"];

export function CouponNumbers({ ctx, init }) {
  const batches = useLoad("batches");
  const blank = { batch: "", club: "", status: "", q: "" };
  const [f, setF] = useState({ ...blank, ...init });
  const [sort, setSort] = useState("number");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState("50");
  const [dq, setDq] = useState(f.q);
  const [moving, setMoving] = useState(null);
  const [bulk, setBulk] = useState(null);
  const [sel, setSel] = useState(() => new Set());          // ticked coupon numbers (unit ids)
  const [run, busy] = useAction();
  useEffect(() => { const t = setTimeout(() => setDq(f.q.trim()), 250); return () => clearTimeout(t); }, [f.q]);
  useEffect(() => { setPage(1); }, [f.batch, f.club, f.status, dq, sort, size]);
  useEffect(() => { setSel(new Set()); }, [f.batch, f.club, f.status, dq, sort, size, page]);
  const qstr = Object.entries({ ...f, q: dq, sort, page, size }).filter(([, v]) => v !== "" && v != null).map(([x, v]) => `${x}=${encodeURIComponent(v)}`).join("&");
  const { data, error, reload } = useLoad(`list/coupons?${qstr}`);
  const set = (x, v) => setF((o) => ({ ...o, [x]: v }));
  const batch = (batches.data || []).find((x) => String(x.id) === f.batch);
  const club = (ctx.clubs || []).find((c) => String(c.id) === f.club);
  const statuses = data ? data.statuses : [];
  const openHolder = (r) => { ctx.switchWs(String(r.club_id)); setTimeout(() => ctx.go("customer", r.holder_id), 0); };
  const canSwitch = (r) => ctx.isAdmin && !r.issue;
  const offOnlyHere = (r) => r.status === "Deactivated" && !r.is_active;      // switched off one by one (not by batch / range)
  async function flip(r) {
    const on = r.status === "Deactivated";
    if (on && !offOnlyHere(r)) return;                                           // the batch / range switch decides
    const x = await run(() => api("units/switch", { method: "POST", body: { units: [r.unit], active: on } }), (y) => y.message);
    if (x) reload();
  }
  const selectable = (r) => canSwitch(r) && (r.status !== "Deactivated" || offOnlyHere(r));
  const pageSel = data ? data.results.filter(selectable) : [];
  const allOn = pageSel.length > 0 && pageSel.every((r) => sel.has(r.unit));
  const tick = (r) => setSel((o) => { const n = new Set(o); if (n.has(r.unit)) n.delete(r.unit); else n.add(r.unit); return n; });
  const tickAll = () => setSel(allOn ? new Set() : new Set(pageSel.map((r) => r.unit)));
  const picked = data ? data.results.filter((r) => sel.has(r.unit)) : [];
  const nOff = picked.filter((r) => r.status === "Deactivated").length, nOn = picked.length - nOff;
  async function bulkFlip(active) {
    const units = picked.filter((r) => (r.status === "Deactivated") === active).map((r) => r.unit);
    const x = await run(() => api("units/switch", { method: "POST", body: { units, active } }), (y) => y.message);
    if (x) { setSel(new Set()); reload(); }
  }
  const switchBtn = (r, wide) => canSwitch(r) && (r.status !== "Deactivated" || offOnlyHere(r))
    ? <button className="chip" style={wide ? { width: "100%" } : null} disabled={busy} onClick={() => flip(r)}>{r.status === "Deactivated" ? "Activate" : "Deactivate"}</button>
    : r.status === "Deactivated" && r.off_reason && r.is_active ? <span className="muted sm">{r.off_reason.replace(/^./, (c) => c.toUpperCase())}</span> : null;
  return (
    <>
      {ctx.isAdmin && <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="btn ghost sm" style={{ width: "auto" }} onClick={() => setBulk({ batch: f.batch || String((batches.data || [])[0]?.id || ""), from: "", to: "", active: false })}>Deactivate or activate numbers…</button>
      </div>}
      <section className="fbar">
        <div className="top2">
          <label className="sinp" htmlFor="cq"><Icon name="search" size={18} /><input id="cq" placeholder="Number, range (35-60), holder or friend" value={f.q} onChange={(e) => set("q", e.target.value)} autoComplete="off" /></label>
          <select className="sel" aria-label="Batch" value={f.batch} onChange={(e) => set("batch", e.target.value)}><option value="">All batches</option>{(batches.data || []).map((x) => <option key={x.id} value={x.id}>{x.code} · #{x.start}–#{x.end}</option>)}</select>
          <select className="sel" aria-label="Club" value={f.club} onChange={(e) => set("club", e.target.value)}><option value="">All clubs</option><option value="none">Not allotted to a club</option>{(ctx.clubs || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select className="sel" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="number">Number ↑</option><option value="-number">Number ↓</option><option value="issued">Recently issued</option><option value="expires">Expiring soonest</option><option value="holder">Holder A–Z</option><option value="club">Club A–Z</option></select>
        </div>
        <div className="fchips" role="group" aria-label="Status">
          {[["", "All"], ...statuses].map(([x, l]) => <button key={x || "all"} className={"chip" + (f.status === x ? " on" : "")} onClick={() => set("status", x)}>{l}{data && <span className="n">{data.counts[x || "all"]}</span>}</button>)}
        </div>
        <Applied items={[["q", "Search", dq], ["batch", "Batch", batch && batch.code], ["club", "Club", f.club && (club ? club.name : "Not allotted")], ["status", "Status", (statuses.find((x) => x[0] === f.status) || [])[1]]]}
          clear={(x) => setF(x === "*" ? blank : { ...f, [x]: "" })} />
      </section>
      <section className="panel">
        {error ? <p className="err">{error}</p> : !data ? <Loading /> : data.results.length === 0 ? <div className="empty"><b>No coupons match</b></div> : <>
          <div className="tw tblonly"><table><thead><tr>
            {ctx.isAdmin && <th className="tick"><input type="checkbox" aria-label="Select all on this page" checked={allOn} disabled={!pageSel.length} onChange={tickAll} /></th>}
            <SortTh label="Coupon" k="number" desc="-number" sort={sort} setSort={setSort} /><th>Status</th><SortTh label="Club" k="club" sort={sort} setSort={setSort} />
            <SortTh label="Given to" k="holder" sort={sort} setSort={setSort} /><SortTh label="Issued" k="issued" sort={sort} setSort={setSort} r />
            <SortTh label="Expires" k="expires" sort={sort} setSort={setSort} r /><th>Friend</th><th />
          </tr></thead><tbody>
            {data.results.map((r) => <tr key={r.unit} className={sel.has(r.unit) ? "picked" : ""}>
              {ctx.isAdmin && <td className="tick">{selectable(r) && <input type="checkbox" aria-label={`Select ${r.batch} #${r.number}`} checked={sel.has(r.unit)} onChange={() => tick(r)} />}</td>}
              <td className="num" style={{ whiteSpace: "nowrap" }}><span className="cdot" style={{ background: r.color }} />{r.batch} <b>#{r.number}</b></td>
              <td><span className={"pill " + (CSTATUS_PILL[r.status] || "grey")}>{r.status}</span></td>
              <td>{r.club || <span className="muted">—</span>}</td>
              <td className="clip">{r.holder ? <><button className="linkbtn" onClick={() => openHolder(r)}>{r.holder}</button><div className="muted sm">{r.purpose}</div></> : <span className="muted">—</span>}</td>
              <td className="r muted num">{ds(r.issued_at)}</td>
              <td className="r muted num">{ds(r.expires_on)}</td>
              <td className="clip">{r.friend || <span className="muted">—</span>}</td>
              <td style={{ textAlign: "right" }}>{r.can_reassign && <button className="chip" onClick={() => setMoving(r)}>Give to another</button>}{switchBtn(r)}</td>
            </tr>)}
          </tbody></table></div>
          <div className="cards">{data.results.map((r) => (
            <div key={r.unit} className={"pc" + (sel.has(r.unit) ? " picked" : "")} style={{ cursor: "default", flexWrap: "wrap" }}>
              {ctx.isAdmin && selectable(r) && <input type="checkbox" className="pc-ck" aria-label={`Select ${r.batch} #${r.number}`} checked={sel.has(r.unit)} onChange={() => tick(r)} />}
              <span className="t"><b><span className="cdot" style={{ background: r.color }} />{r.batch} #{r.number}</b>
                <i>{r.holder ? `${r.holder}${r.club ? " · " + r.club : ""}` : r.club || "Not given to a club yet"}</i>
                {(r.expires_on || r.friend) && <i>{r.friend ? `Friend: ${r.friend}` : `Expires ${ds(r.expires_on)}`}</i>}</span>
              <span className={"pill " + (CSTATUS_PILL[r.status] || "grey")}>{r.status}</span>
              {r.can_reassign && <button className="chip" style={{ width: "100%" }} onClick={() => setMoving(r)}>Give to another customer</button>}
              {switchBtn(r, true)}
            </div>))}</div>
          <Pager data={data} page={page} setPage={setPage} size={size} setSize={setSize} sizes={[25, 50, 100, 200]} />
        </>}
      </section>
      {sel.size > 0 && (
        <div className="selbar" role="region" aria-label="Selected coupons">
          <b>{sel.size} selected</b>
          {nOn > 0 && <button className="btn danger sm" disabled={busy} onClick={() => bulkFlip(false)}>Deactivate {nOn}</button>}
          {nOff > 0 && <button className="btn sm" disabled={busy} onClick={() => bulkFlip(true)}>Activate {nOff}</button>}
          <button className="linkbtn" onClick={() => setSel(new Set())}>Clear</button>
        </div>
      )}
      {bulk && (
        <Sheet title={bulk.active ? "Activate coupon numbers" : "Deactivate coupon numbers"} onClose={() => setBulk(null)}>
          <form onSubmit={async (e) => { e.preventDefault(); const x = await run(() => api("units/switch", { method: "POST", body: bulk }), (y) => y.message); if (x) { setBulk(null); reload(); } }}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="seg" role="tablist"><button type="button" className={!bulk.active ? "on" : ""} onClick={() => setBulk({ ...bulk, active: false })}>Deactivate</button><button type="button" className={bulk.active ? "on" : ""} onClick={() => setBulk({ ...bulk, active: true })}>Activate</button></div>
            <p className="muted" style={{ margin: 0 }}>{bulk.active ? "These numbers can be issued again." : "Damaged or lost leaflets: they can't be issued and are left out of club stock. Coupons already given out aren't changed (pause those from the customer's page)."}</p>
            <Field label="Batch" id="ub" as="select" value={bulk.batch} onChange={(e) => setBulk({ ...bulk, batch: e.target.value })} required>{(batches.data || []).map((x) => <option key={x.id} value={x.id}>{x.code}{x.name ? " · " + x.name : ""} · #{x.start}–#{x.end}</option>)}</Field>
            <div className="btns"><Field label="From #" id="uf" kind="number" value={bulk.from} onChange={(e) => setBulk({ ...bulk, from: e.target.value })} required /><Field label="To # (blank = just one)" id="ut" kind="number" value={bulk.to} onChange={(e) => setBulk({ ...bulk, to: e.target.value })} /></div>
            <div className="btns"><button type="button" className="btn ghost" onClick={() => setBulk(null)}>Cancel</button><button className={"btn" + (bulk.active ? "" : " danger")} disabled={busy}>{bulk.active ? "Activate" : "Deactivate"}</button></div>
          </form>
        </Sheet>
      )}
      {moving && (
        <Sheet title={`Give ${moving.label} to another customer`} onClose={() => setMoving(null)} wide>
          <IssueFlow ctx={{ ...ctx, club: moving.club_id, clubName: moving.club }} d={{ ...moving, issue: moving.issue }}
            reassign={{ issue: moving.issue, holder: moving.holder, purpose: moving.purpose }}
            reset={() => { setMoving(null); reload(); }} onCancel={() => setMoving(null)} />
        </Sheet>
      )}
    </>
  );
}

function BatchesAndRanges({ ctx, see }) {
  const b = useLoad("batches");
  const a = useLoad("allocations");
  const [run, busy] = useAction();
  const [adding, setAdding] = useState(false);
  const [del, setDel] = useState(null);
  const [valid, setValid] = useState(null);
  const [taking, setTaking] = useState(null);
  const [editing, setEditing] = useState(null);
  const [offBatch, setOffBatch] = useState(null);
  const [rq, setRq] = useState("");
  const [rsort, setRsort] = useState("club");
  if (b.error || a.error) return <p className="err">{b.error || a.error}</p>;
  if (!b.data || !a.data) return <Loading />;
  async function remove() {
    const x = del; setDel(null);
    const r = await run(() => api(`batches/${x.id}`, { method: "DELETE" }), `${x.code} and its coupon numbers were permanently deleted.`);
    if (r) { b.reload(); a.reload(); }
  }
  return (
    <>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }} data-tour="coupon-actions">
        <button className="btn" style={{ width: "auto" }} onClick={() => ctx.go("allocate")} disabled={!b.data.length}>Allocate a range to a club</button>
        <button className="btn ghost" style={{ width: "auto" }} onClick={() => setAdding(true)}>+ New print batch</button>
      </div>
      <div className="split">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p className="lbl">Print batches</p>
          {b.data.length === 0 && <Empty>No batches yet. Add the first print batch.</Empty>}
          {b.data.map((x) => (
            <div key={x.id} className={"card bcard" + (x.is_active ? "" : " off")} style={{ "--bc": x.color }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}><span className="bsw" style={{ background: x.color }} /><b style={{ flex: 1 }}>{x.code}{x.name ? " · " + x.name : ""}</b>
                {!x.is_active && <span className="pill bad">Deactivated</span>}<span className="tag grey">#{x.start} – #{x.end}</span></div>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, color: "var(--muted)" }}><span>{x.quantity} printed</span><span>{x.with_clubs} with clubs</span><span>{x.issued} issued</span><span>{x.free} not allocated</span>{x.is_active && x.off > 0 && <span>{x.off} deactivated</span>}</div>
              <div className="rowflex"><span className="pill gold">Valid {x.valid_days} days after issue</span><button className="linkbtn" onClick={() => setValid({ ...x, v: String(x.valid_days) })}>Change</button><span style={{ flex: 1 }} /><button className="btn ghost sm" onClick={() => see({ batch: String(x.id) })}>See its coupons →</button></div>
              <div className="rowflex">
                <span className="swatches" role="group" aria-label={`Colour for ${x.code}`}>{BATCH_COLORS.map((c) => <button key={c} type="button" aria-label={"Colour " + c} className={c === x.color ? "on" : ""} style={{ background: c }} disabled={busy}
                  onClick={async () => { if (c !== x.color && await run(() => api(`batches/${x.id}`, { method: "PATCH", body: { color: c } }), `${x.code} colour changed.`)) { b.reload(); a.reload(); } }} />)}</span>
                <span style={{ flex: 1 }} />
                {x.is_active ? <button className="chip" disabled={busy} onClick={() => setOffBatch(x)}>Deactivate batch</button>
                  : <button className="chip" disabled={busy} onClick={async () => { if (await run(() => api(`batches/${x.id}`, { method: "PATCH", body: { is_active: true } }), (y) => y.message)) { b.reload(); a.reload(); ctx.refreshClubs(); } }}>Activate batch</button>}
              </div>
              {x.deletable ? <button className="btn danger" style={{ alignSelf: "flex-start" }} onClick={() => setDel(x)}>Delete batch permanently</button>
                : <span className="tag gold" style={{ alignSelf: "flex-start" }}><Icon name="lock" size={12} width={2} />In use ({x.issued} issued) · can't be deleted</span>}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p className="lbl">Ranges given to clubs</p>
          {a.data.length === 0 ? <Empty>Nothing allocated yet.</Empty> : <>
            <label className="sinp" htmlFor="rq"><Icon name="search" size={18} /><input id="rq" placeholder="Search club, batch or a number" value={rq} onChange={(e) => setRq(e.target.value)} autoComplete="off" /></label>
            {(() => {
              const t = rq.trim().toLowerCase().replace(/^#/, "");
              const n = /^\d+$/.test(t) ? Number(t) : null;
              const rows = a.data.filter((x) => !t || (n != null ? n >= x.start && n <= x.end : (x.club + " " + x.batch).toLowerCase().includes(t)));
              const key = rsort.replace(/^-/, ""), dir = rsort.startsWith("-") ? -1 : 1;
              const val = (x) => key === "numbers" ? x.start : key === "unused" ? x.unused : key === "date" ? x.date || "" : String(x[key] || "").toLowerCase();
              rows.sort((p, q) => (val(p) > val(q) ? 1 : val(p) < val(q) ? -1 : 0) * dir);
              if (!rows.length) return <Empty>No range matches "{rq}".</Empty>;
              return (
                <div className="tbl-wrap"><table style={{ minWidth: 520 }}><thead><tr>
                  <SortTh label="Club" k="club" desc="-club" sort={rsort} setSort={setRsort} /><SortTh label="Batch" k="batch" desc="-batch" sort={rsort} setSort={setRsort} />
                  <SortTh label="Numbers" k="numbers" desc="-numbers" sort={rsort} setSort={setRsort} /><SortTh label="Unused" k="-unused" desc="unused" sort={rsort} setSort={setRsort} r /><th style={{ textAlign: "right" }} />
                </tr></thead><tbody>
                  {rows.map((x) => <tr key={x.id} className={x.is_active && x.batch_active && x.club_active !== false ? "" : "rowoff"}>
                    <td><button className="linkbtn" onClick={() => see({ club: String(x.club_id) })}>{x.club}</button></td>
                    <td style={{ whiteSpace: "nowrap" }}><span className="cdot" style={{ background: x.color }} /><button className="linkbtn" onClick={() => see({ batch: String(x.batch_id) })}>{x.batch}</button></td>
                    <td className="num"><button className="linkbtn" onClick={() => see({ batch: String(x.batch_id), club: String(x.club_id), q: `${x.start}-${x.end}` })}>#{x.start} – #{x.end}</button>
                      {x.club_active === false ? <div><span className="pill bad">Club disabled</span></div> : null}{!x.is_active ? <div><span className="pill bad">Deactivated</span></div> : !x.batch_active ? <div><span className="pill bad">Batch deactivated</span></div> : null}</td>
                    <td className="r num">{x.unused} of {x.quantity}{x.off > 0 && <div className="muted sm">{x.off} deactivated</div>}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}><button className="chip" onClick={() => setEditing({ ...x, s: String(x.start), e: String(x.end) })}>Edit</button>{x.unused > 0 && <> <button className="chip" onClick={() => setTaking(x)}>Take back</button></>}</td></tr>)}
                </tbody></table></div>
              );
            })()}
            <p className="hint">Tap a club, batch or range to see its coupon numbers.</p>
          </>}
        </div>
      </div>
      {adding && <BatchForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); b.reload(); }} />}
      {valid && (
        <Sheet title={`Validity for ${valid.code}`} onClose={() => setValid(null)}>
          <p className="muted">How many days a coupon from this batch can be used after it's issued. Coupons already issued keep their expiry date.</p>
          <ValidChips value={valid.v} onChange={(v) => setValid({ ...valid, v })} />
          <div className="btns"><button className="btn ghost" onClick={() => setValid(null)}>Cancel</button><button className="btn" disabled={busy} onClick={async () => { const r = await run(() => api(`batches/${valid.id}`, { method: "PATCH", body: { valid_days: valid.v } }), `${valid.code}: coupons now valid ${valid.v} days after issue.`); if (r) { setValid(null); b.reload(); } }}>Save</button></div>
        </Sheet>
      )}
      {editing && <RangeEdit x={editing} setX={setEditing} busy={busy} run={run} done={() => { setEditing(null); a.reload(); b.reload(); ctx.refreshClubs(); }} all={a.data} />}
      {offBatch && (
        <Sheet title={`Deactivate ${offBatch.code}?`} onClose={() => setOffBatch(null)}>
          <p style={{ margin: 0 }}>Its {offBatch.with_clubs} unused coupons at clubs can't be issued and are left out of club stock. Coupons already given out ({offBatch.issued}) keep working. You can activate it again any time.</p>
          <div className="btns"><button className="btn ghost" onClick={() => setOffBatch(null)}>Cancel</button><button className="btn danger" disabled={busy} onClick={async () => { const x = offBatch; setOffBatch(null); if (await run(() => api(`batches/${x.id}`, { method: "PATCH", body: { is_active: false } }), (y) => y.message)) { b.reload(); a.reload(); ctx.refreshClubs(); } }}>Deactivate</button></div>
        </Sheet>
      )}
      {taking && (
        <Sheet title={`Take back from ${taking.club}?`} onClose={() => setTaking(null)}>
          <p style={{ margin: 0 }}>{taking.unused} unused coupons from {taking.batch} #{taking.start} – #{taking.end} go back to the batch, so you can allocate them again. Coupons already issued stay with the club.</p>
          <div className="btns"><button className="btn ghost" onClick={() => setTaking(null)}>Cancel</button><button className="btn" disabled={busy} onClick={async () => { const x = taking; setTaking(null); const r = await run(() => api(`allocations/${x.id}/return`, { method: "POST" }), (y) => y.message); if (r) { a.reload(); b.reload(); ctx.refreshClubs(); } }}>Take back</button></div>
        </Sheet>
      )}
      {del && (
        <Sheet title={`Delete ${del.code}?`} onClose={() => setDel(null)}>
          <p style={{ margin: 0 }}>This permanently removes the batch, its {del.quantity} coupon numbers and any ranges given to clubs from it. No coupon from it has been issued. This can't be undone.</p>
          <div className="btns"><button className="btn ghost" onClick={() => setDel(null)}>Cancel</button><button className="btn danger" onClick={remove} disabled={busy}>Delete permanently</button></div>
        </Sheet>
      )}
    </>
  );
}

function RangeEdit({ x, setX, busy, run, done, all }) {
  const ns = parseInt(x.s, 10), ne = parseInt(x.e, 10);
  let msg = "", ok = false;
  if (isNaN(ns) || isNaN(ne)) msg = "Enter both numbers.";
  else if (ns > ne) msg = "“From” must be smaller than “To”.";
  else if (ns < x.batch_start || ne > x.batch_end) msg = `${x.batch} only has numbers #${x.batch_start} – #${x.batch_end}.`;
  else {
    const clash = all.find((o) => o.id !== x.id && o.batch_id === x.batch_id && ns <= o.end && ne >= o.start);
    if (clash) msg = `#${Math.max(ns, clash.start)} – #${Math.min(ne, clash.end)} already belong to ${clash.club}.`;
    else if (ns === x.start && ne === x.end) msg = "No change to the numbers.";
    else {
      let add = Math.max(0, x.start - ns) + Math.max(0, ne - x.end), cut = Math.max(0, ns - x.start) + Math.max(0, x.end - ne);
      if (add && x.club_active === false) { msg = `${x.club} is disabled, so it can't get more coupons. You can only take numbers back.`; add = -1; }
      else msg = `${x.club} will have ${x.batch} #${ns} – #${ne} (${ne - ns + 1} coupons)` + (add ? ` · ${add} added` : "") + (cut ? ` · ${cut} taken back` : "") + ".";
      ok = add >= 0;
    }
  }
  const save = async (body, m) => { if (await run(() => api(`allocations/${x.id}`, { method: "PATCH", body }), (y) => y.message || m)) done(); };
  return (
    <Sheet title={`Edit range · ${x.club}`} onClose={() => setX(null)}>
      <p className="muted" style={{ margin: 0 }}><span className="cdot" style={{ background: x.color }} />{x.batch} · now #{x.start} – #{x.end} · {x.issued} issued, {x.unused} unused. Numbers you remove go back to the batch; issued coupons must stay inside the range.</p>
      <div className="btns"><Field label="From #" id="rs" kind="number" value={x.s} onChange={(e) => setX({ ...x, s: e.target.value })} /><Field label="To #" id="re" kind="number" value={x.e} onChange={(e) => setX({ ...x, e: e.target.value })} /></div>
      <div className={"banner " + (ok ? "ok" : msg === "No change to the numbers." ? "info" : "bad")}>{msg}</div>
      <button className="btn" disabled={!ok || busy} onClick={() => save({ start: ns, end: ne })}>Save range</button>
      <div className="sep" />
      <p className="lbl" style={{ margin: 0 }}>Switch this range</p>
      <p className="muted" style={{ margin: 0 }}>{x.is_active ? "Deactivating stops its unused coupons from being issued and leaves them out of the club's stock. Coupons already given out keep working." : "This range is deactivated. Activate it to let the club issue its coupons again."}</p>
      {x.is_active ? <button className="btn danger" disabled={busy} onClick={() => save({ is_active: false })}>Deactivate range</button>
        : x.club_active === false ? <p className="banner bad" style={{ margin: 0 }}>{x.club} is disabled. Enable the club first, then activate this range.</p>
        : <button className="btn ghost" disabled={busy} onClick={() => save({ is_active: true })}>Activate range</button>}
    </Sheet>
  );
}

export function ValidChips({ value, onChange }) {
  const preset = ["15", "30", "45", "60", "90"];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="chips">{preset.map((v) => <button type="button" key={v} className={"chip" + (String(value) === v ? " on" : "")} onClick={() => onChange(v)}>{v} days</button>)}</div>
      <Field label="Or type the number of days (1–365)" id="vd" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
    </div>
  );
}

function BatchForm({ onClose, onSaved }) {
  const [f, setF] = useState({ name: "", start: "1", end: "1000", print_date: "", valid_days: "30" });
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(e) {
    e.preventDefault();
    const r = await run(() => api("batches", { method: "POST", body: f }), (x) => `${x.code} created with ${x.quantity} coupons.`);
    if (r) onSaved(r);
  }
  return (
    <Sheet title="New print batch" onClose={onClose}>
      <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <p className="muted">Numbers can repeat across batches. Each coupon is identified by batch + number, so print the batch code on the bundle label.</p>
        <Field label="Batch name (optional)" id="bn" value={f.name} onChange={set("name")} placeholder="e.g. Diwali batch" />
        <div className="btns"><Field label="First number" id="bs" kind="number" value={f.start} onChange={set("start")} required /><Field label="Last number" id="be" kind="number" value={f.end} onChange={set("end")} required /></div>
        <Field label="Print date" id="bd" type="date" value={f.print_date} onChange={set("print_date")} max={new Date().toISOString().slice(0, 10)} />
        <p className="lbl" style={{ marginTop: 4 }}>Valid for how many days after it's issued?</p>
        <ValidChips value={f.valid_days} onChange={(v) => setF({ ...f, valid_days: v })} />
        {f.valid_days && <div className="banner info">A coupon issued today would expire on {fmtDate(new Date(Date.now() + Number(f.valid_days) * 864e5).toISOString())}. Expired coupons can't be used for Day 1 or Day 2.</div>}
        <div className="btns"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={busy}>Create batch</button></div>
      </form>
    </Sheet>
  );
}

export function Allocate({ ctx, arg }) {
  const b = useLoad("batches");
  const a = useLoad("allocations");
  const cl = useLoad("clubs");
  const [batch, setBatch] = useState(null);
  const [club, setClub] = useState(arg ? Number(arg) : ctx.club ? Number(ctx.club) : null);
  const [s, setS] = useState("");
  const [e, setE] = useState("");
  const [run, busy] = useAction();
  if (b.error || a.error || cl.error) return <p className="err">{b.error || a.error || cl.error}</p>;
  if (!b.data || !a.data || !cl.data) return <Loading />;
  if (!b.data.length) {
    return (
      <div className="card" style={{ maxWidth: 560 }}>
        <p className="h2">Add a print batch first</p>
        <p className="muted">Coupons are allocated from a print batch (for example batch A, #1 – #5000). Create the batch in Coupon inventory, then come back here to give a range to a club.</p>
        <button className="btn" onClick={() => ctx.go("coupons")}>Go to Coupon inventory</button>
      </div>
    );
  }
  const active = cl.data.filter((c) => c.is_active);
  const usable = b.data.filter((x) => x.is_active);
  const bt = usable.find((x) => x.id === batch) || usable[0] || b.data[0];
  const taken = a.data.filter((x) => x.batch === bt.code);
  const maxEnd = taken.reduce((m, x) => Math.max(m, x.end), bt.start - 1);
  const ns = parseInt(s, 10), ne = parseInt(e, 10);
  const clubName = (active.find((c) => c.id === club) || {}).name;
  let msg = "", ok = false;
  if (!clubName) msg = "Choose a club.";
  else if (isNaN(ns) || isNaN(ne)) msg = "Enter both numbers.";
  else if (ns > ne) msg = "“From” must be smaller than “To”.";
  else if (ns < bt.start || ne > bt.end) msg = `${bt.code} only has numbers #${bt.start} – #${bt.end}.`;
  else {
    const clash = taken.find((x) => ns <= x.end && ne >= x.start);
    if (clash) msg = `Numbers #${Math.max(ns, clash.start)} – #${Math.min(ne, clash.end)} already belong to ${clash.club}. A coupon can belong to only one club.`;
    else { msg = `${ne - ns + 1} coupons (${bt.code} #${ns} – #${ne}) will go to ${clubName}.`; ok = true; }
  }
  async function save() {
    const r = await run(() => api("allocations", { method: "POST", body: { batch: bt.id, club, start: ns, end: ne } }), (x) => `${x.quantity} coupons allocated to ${clubName}.`);
    if (r) { ctx.refreshClubs(); ctx.go("coupons"); }
  }
  function nextFree() {
    if (maxEnd >= bt.end) return;
    setS(String(maxEnd + 1));
  }
  const mine = club ? a.data.filter((x) => x.club_id === club) : [];
  return (
    <div className="split">
      <div className="card">
        <p className="lbl">1 · Club</p>
        <Field label="Which club gets these coupons?" id="acl" as="select" value={club || ""} onChange={(x) => setClub(x.target.value ? Number(x.target.value) : null)}>
          <option value="">Choose a club…</option>
          {active.map((c) => <option key={c.id} value={c.id}>{c.name}{c.city ? " · " + c.city : ""}</option>)}
        </Field>
        {!active.length && <p className="muted">No active clubs yet. Add clubs first (Clubs or Import from Excel).</p>}
        <p className="lbl" style={{ marginTop: 6 }}>2 · Print batch</p>
        <div className="chips">{b.data.map((x) => <button key={x.id} className={"chip" + (bt.id === x.id ? " on" : "")} disabled={!x.is_active} title={x.is_active ? "" : "Deactivated"} onClick={() => setBatch(x.id)}><span className="cdot" style={{ background: x.color }} />{x.code}{x.is_active ? "" : " · deactivated"}</button>)}</div>
        <p className="muted">{maxEnd < bt.end ? <>Next free numbers in {bt.code}: #{maxEnd + 1} – #{bt.end} <button type="button" className="linkbtn" style={{ display: "inline", padding: 0 }} onClick={nextFree}>Use next free</button></> : `Every number in ${bt.code} is allocated. Print a new batch.`}</p>
        <p className="lbl" style={{ marginTop: 6 }}>3 · Coupon numbers</p>
        <div className="btns"><Field label="From #" id="as" kind="number" value={s} onChange={(x) => setS(x.target.value)} /><Field label="To #" id="ae" kind="number" value={e} onChange={(x) => setE(x.target.value)} /></div>
        <div className={"banner " + (ok ? "ok" : "bad")}>{msg}</div>
        <button className="btn" style={{ width: "100%" }} disabled={!ok || busy} onClick={save}>Allocate coupons</button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {clubName && (
          <div className="card">
            <p className="lbl">{clubName} already has</p>
            {mine.length ? mine.map((x) => <Kv key={x.id} k={x.batch} v={`#${x.start} – #${x.end}`} />) : <p className="muted">No coupons yet.</p>}
          </div>
        )}
        <div className="card">
          <p className="lbl">Already given out in {bt.code}</p>
          {taken.length ? taken.map((x) => <Kv key={x.id} k={x.club} v={`#${x.start} – #${x.end}`} />) : <p className="muted">Nothing yet.</p>}
        </div>
      </div>
    </div>
  );
}

// ---------------- password resets ----------------
export function Resets() {
  const { data, error, reload } = useLoad("resets");
  const users = useLoad("users");
  const [pick, setPick] = useState("");
  const [direct, setDirect] = useState(null);
  const [run, busy] = useAction();
  const [gen, setGen] = useState({});
  const toast = useToast();
  if (error) return <p className="err">{error}</p>;
  if (!data) return <Loading />;
  async function generate(r) {
    const x = await run(() => api(`resets/${r.id}/generate`, { method: "POST" }));
    if (x) { setGen({ ...gen, [r.id]: x }); reload(); }
  }
  async function resetNow() {
    const usr = (users.data || []).find((x) => String(x.id) === pick);
    const x = await run(() => api(`users/${pick}/reset`, { method: "POST" }));
    if (x) { setDirect({ ...x, name: usr ? usr.name : "" }); reload(); }
  }
  async function reject(r) {
    const x = await run(() => api(`resets/${r.id}/reject`, { method: "POST", body: {} }), "Request rejected.");
    if (x) reload();
  }
  return (
    <>
      <p className="muted" style={{ maxWidth: "62ch" }}>You never see anyone's password. You generate a one-time temporary password and send it on WhatsApp yourself. It expires in 24 hours and must be changed at first login.</p>
      <div className="card" style={{ maxWidth: 640 }}>
        <p className="lbl">Reset a Club Owner's password</p>
        <p className="muted">Use this when someone calls you, without waiting for a request from the login page.</p>
        <div className="btns" style={{ alignItems: "flex-end" }}>
          <Field label="Club Owner" id="rsu" as="select" value={pick} onChange={(e) => { setPick(e.target.value); setDirect(null); }}>
            <option value="">Choose…</option>
            {(users.data || []).filter((x) => x.role !== "ADMIN" && x.is_active).map((x) => <option key={x.id} value={x.id}>{x.name} · {x.club_name || ""} · {x.username}</option>)}
          </Field>
          <button className="btn" disabled={!pick || busy} onClick={resetNow}>Generate password</button>
        </div>
        {direct && (
          <>
            <div className="pwd">{direct.password}</div>
            <div className="msg">{direct.message}</div>
            <div className="btns"><button className="btn ghost" onClick={() => copyText(direct.password, toast)}>Copy password</button><button className="btn" onClick={() => copyText(direct.message, toast)}>Copy WhatsApp message</button></div>
            <p className="muted">This password is shown only now.</p>
          </>
        )}
      </div>
      <p className="lbl" style={{ marginTop: 6 }}>Requests from the login page</p>
      {data.length === 0 && <Empty>No password reset requests.</Empty>}
      <div className="split even">
        {data.map((r) => (
          <div key={r.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{r.name}</b><span className={"tag " + (r.status === "PENDING" ? "gold" : r.status === "REJECTED" ? "red" : r.status === "COMPLETED" ? "" : "grey")}>{r.status.charAt(0) + r.status.slice(1).toLowerCase()}</span></div>
            <p className="muted">{r.role} · {r.club} · {fmtDate(r.created_at)}{r.reason ? ` · “${r.reason}”` : ""}</p>
            {gen[r.id] ? (
              <>
                <div className="pwd">{gen[r.id].password}</div>
                <div className="msg">{gen[r.id].message}</div>
                <div className="btns"><button className="btn ghost" onClick={() => copyText(gen[r.id].password, toast)}>Copy password</button><button className="btn" onClick={() => copyText(gen[r.id].message, toast)}>Copy WhatsApp message</button></div>
                <p className="muted">This password is shown only now.</p>
              </>
            ) : r.status === "PENDING" ? (
              <div className="btns"><button className="btn" disabled={busy} onClick={() => generate(r)}>Generate password</button><button className="btn ghost" disabled={busy} onClick={() => reject(r)}>Reject</button></div>
            ) : (r.status === "GENERATED" || r.status === "EXPIRED") ? (
              <button className="btn ghost" disabled={busy} onClick={() => generate(r)}>Generate a new password</button>
            ) : null}
          </div>
        ))}
      </div>
    </>
  );
}

export function AuditLog() {
  const [kind, setKind] = useState("logins");
  const { data, error } = useLoad(`audit?kind=${kind}`);
  const label = { login: "Logged in", login_failed: "Wrong password", logout: "Logged out" };
  return (
    <>
      <div className="chips">
        <button className={"chip" + (kind === "logins" ? " on" : "")} onClick={() => setKind("logins")}>Logins</button>
        <button className={"chip" + (kind === "changes" ? " on" : "")} onClick={() => setKind("changes")}>Changes</button>
      </div>
      <p className="muted">{kind === "logins" ? "Who logged in, when and from where (latest 500). Wrong-password attempts are listed too." : "The latest 500 creates, edits and deletes. Passwords are never recorded."}</p>
      {error ? <p className="err">{error}</p> : !data ? <Loading /> : !data.length ? <Empty>Nothing yet.</Empty> : (
        <div className="tbl-wrap"><table><thead><tr><th>When</th><th>Who</th><th>Club</th><th>{kind === "logins" ? "What" : "Action"}</th><th>{kind === "logins" ? "IP address" : "Record"}</th></tr></thead><tbody>
          {data.map((a, i) => (
            <tr key={i}>
              <td>{new Date(a.at).toLocaleString("en-IN")}</td>
              <td>{a.name || a.who}{a.role && <span className="muted"> · {a.role}</span>}</td>
              <td>{a.club}</td>
              <td>{kind === "logins" ? <span className={"tag" + (a.action === "login_failed" ? " red" : a.action === "logout" ? " grey" : "")}>{label[a.action] || a.action}</span> : a.action.replace(/_/g, " ")}</td>
              <td>{kind === "logins" ? a.ip : <>{a.entity.replace(/_/g, " ")} {a.entity_id && "#" + a.entity_id}</>}</td>
            </tr>
          ))}
        </tbody></table></div>
      )}
    </>
  );
}

// ---------------- Excel import ----------------
export function ImportExcel({ ctx }) {
  const [file, setFile] = useState(null);
  const [check, setCheck] = useState(null);
  const [result, setResult] = useState(null);
  const [run, busy] = useAction();
  const toast = useToast();

  async function send(commit) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("commit", commit ? "1" : "0");
    const r = await run(() => api("import", { method: "POST", body: fd }));
    if (!r) return;
    if (commit && r.created) { setResult(r); setCheck(null); ctx.refreshClubs(); toast("Import done."); }
    else setCheck(r);
  }
  async function downloadTemplate() {
    const res = await run(() => api("import/template", { raw: true }));
    if (!res) return;
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a"); a.href = url; a.download = "club-import-template.xlsx"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function downloadCsv() {
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const lines = [["Club", "Club Owner", "Mobile", "Username", "Temporary password", "WhatsApp message"].map(q).join(",")]
      .concat(result.logins.map((l) => [l.club, l.name, l.mobile, l.username, l.password, l.message].map(q).join(",")));
    const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "club-owner-logins.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  if (result) {
    return (
      <>
        <div className="banner ok"><b>Created {result.summary.new_clubs} club(s), {result.logins.length} Club Owner login(s) and {result.coaches_created} coach(es).</b></div>
        {result.logins.length > 0 && (
          <>
            <div className="banner warn" style={{ cursor: "default" }}>These temporary passwords are shown only now and work for {result.expires_hours} hours. Send each message, or download the file, before leaving this page.</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button className="btn" onClick={downloadCsv}>Download logins (CSV)</button>
              <button className="btn ghost" onClick={() => copyText(result.logins.map((l) => l.message).join("\n\n"), toast)}>Copy all messages</button>
            </div>
            <div className="split even">
              {result.logins.map((l) => (
                <div key={l.username} className="card">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{l.name}</b><span className="tag">{l.club}</span></div>
                  <Kv k="Username" v={l.username} /><Kv k="Mobile" v={l.mobile} /><Kv k="Temporary password" v={l.password} />
                  <div className="btns">
                    <button className="btn ghost" onClick={() => copyText(l.message, toast)}>Copy message</button>
                    <a className="btn" style={{ textDecoration: "none" }} href={`https://wa.me/91${l.mobile}?text=${encodeURIComponent(l.message)}`} target="_blank" rel="noopener">Send on WhatsApp</a>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn ghost" onClick={() => ctx.go("clubs")}>See clubs</button>
          <button className="btn ghost" onClick={() => { setResult(null); setFile(null); }}>Import another file</button>
        </div>
      </>
    );
  }

  const s = check && check.summary;
  return (
    <>
      <div className="split">
        <div className="card">
          <p className="lbl">1 · Fill in the template</p>
          <p className="muted">Sheet <b>Clubs</b>: new club, its Club Owner and the Owner's upline / sponsor. Sheet <b>Coaches</b>: coach and the coach's upline / sponsor. Name, mobile and Herbalife ID are required for every person. To add only coaches, leave the Clubs sheet empty.</p>
          <button type="button" className="btn ghost" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={downloadTemplate}>Download template (.xlsx)</button>
          <p className="muted">The template's Coaches sheet has a dropdown of your current clubs, so club names match exactly.</p>
          <p className="lbl" style={{ marginTop: 8 }}>2 · Upload it</p>
          <input className="inp" style={{ paddingTop: 10 }} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { setFile(e.target.files[0] || null); setCheck(null); }} aria-label="Excel file" />
          <button className="btn" style={{ width: "100%" }} disabled={!file || busy} onClick={() => send(false)}>{busy ? <span className="spin" /> : "Check file"}</button>
          <p className="muted">Checking changes nothing. You'll see every problem with its row number first.</p>
        </div>
        <div className="card">
          <p className="lbl">What gets created</p>
          <p className="muted">A club for each new club name, one Club Owner login per club (username = Herbalife ID, or they can use their mobile), and the coaches. Each Owner gets a temporary password to change at first login.</p>
          <p className="muted">Existing clubs are reused. Coaches already in a club (same mobile) are skipped.</p>
        </div>
      </div>
      {check && check.summary && check.summary.clubs_skipped > 0 && !check.ok && <p className="muted">Already set up in the app (skipped): {check.summary.skipped_rows.map((r) => r.club).join(", ")}.</p>}
      {check && !check.ok && (
        <div className="card">
          <div className="banner bad"><b>{check.errors.length} problem{check.errors.length > 1 ? "s" : ""} to fix.</b>&nbsp;Nothing was created. Fix these rows in Excel and upload again.</div>
          <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>{check.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}
      {check && check.ok && (
        <div className="card">
          <div className="banner ok"><b>Everything looks good.</b>&nbsp;{s.new_clubs} new club(s), {s.owners} Club Owner login(s), {s.coaches} coach(es){s.coaches_skipped ? `, ${s.coaches_skipped} already in the app` : ""}.</div>
          {s.clubs_skipped > 0 && <p className="muted" style={{ margin: 0 }}>Already set up in the app, so left as they are: {s.skipped_rows.map((r) => r.club).join(", ")}.</p>}
          {s.rows.length > 0 && (
            <div className="tbl-wrap"><table><thead><tr><th>Club</th><th>Club Owner</th><th>Mobile</th><th>Herbalife ID</th><th>Upline</th></tr></thead><tbody>
              {s.rows.map((r, i) => <tr key={i}><td>{r.club} {!r.new_club && <span className="tag grey">existing</span>}</td><td>{r.owner}</td><td>{r.mobile}</td><td>{r.herbalife_id}</td><td>{r.upline}</td></tr>)}
            </tbody></table></div>
          )}
          {s.coach_rows.length > 0 && (
            <div className="tbl-wrap"><table><thead><tr><th>Club</th><th>Coach</th><th>Mobile</th><th>Upline</th></tr></thead><tbody>
              {s.coach_rows.map((r, i) => <tr key={i}><td>{r.club}</td><td>{r.coach} {r.skip && <span className="tag grey">already added</span>}</td><td>{r.mobile}</td><td>{r.upline}</td></tr>)}
            </tbody></table></div>
          )}
          <button className="btn" disabled={busy || (!s.owners && !s.coaches)} onClick={() => send(true)}>{!s.owners && !s.coaches ? "Nothing new to create" : `Create ${s.new_clubs ? s.new_clubs + " club(s), " : ""}${s.owners} login(s) and ${s.coaches} coach(es)`}</button>
        </div>
      )}
    </>
  );
}
