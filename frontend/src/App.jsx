import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { api, hasToken, setToken, setUnauthorizedHandler } from "./api";
import { Icon, LangSwitch, Loading, Splash, ToastProvider } from "./ui";
import { ChangePassword, Login } from "./screens/Auth";
import { Allocate, AuditLog, ClubDetail, Clubs, Coupons, ImportExcel, Resets } from "./screens/Admin";
import { Customer } from "./screens/Customers";
import { Cvc, Launch, More, Tree, Trials, Weekly } from "./screens/Club";
import { Users } from "./screens/Users";
import { Past } from "./screens/Past";
import { PwaBar, useInstall } from "./pwa";
import { Guide, guideSteps } from "./Guide";
import { AdminOverview, ClubHome, CoachesList, CustomersList, DeskPage, ReferralsList, SearchOverlay } from "./screens/V2";

// Pages per workspace. The Admin console looks after every club; a club workspace is where coupons, visitors and programs are recorded.
const ADMIN_PAGES = {
  overview: ["Overview", AdminOverview], clubs: ["Clubs", Clubs], club: ["Club details", ClubDetail], coupons: ["Coupons", Coupons],
  allocate: ["Allocate coupons", Allocate], users: ["Users", Users], resets: ["Password resets", Resets], import: ["Import from Excel", ImportExcel],
  audit: ["Activity log", AuditLog], password: ["Change password", ChangePassword], more: ["More", More],
};
const CLUB_PAGES = {
  home: ["Home", ClubHome], desk: ["Coupon desk", DeskPage], customers: ["Customers", CustomersList], customer: ["Customer", Customer],
  referrals: ["Referrals", ReferralsList], trials: ["Programs", Trials], cvc: ["Programs", Cvc], weekly: ["Programs", Weekly],
  coaches: ["Coaches", CoachesList], tree: ["Referral trees", Tree], past: ["Past records", Past], more: ["More", More], password: ["Change password", ChangePassword],
};

const SELF_TITLED = ["overview", "home", "desk", "customers", "referrals", "coaches", "clubs", "password", "users"];

function parseHash() {
  const h = (window.location.hash || "").replace(/^#/, "");
  const i = h.indexOf("/");
  const name = i < 0 ? h : h.slice(0, i);
  const arg = i < 0 ? null : decodeURIComponent(h.slice(i + 1));
  return { name: name || "", arg: arg || null };
}
const store = {
  get: (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
};
const initials = (s) => (s || "").split(/[\s·]+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

export default function App() {
  return <ToastProvider><Shell /></ToastProvider>;
}

function Shell() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(hasToken());
  const [route, setRoute] = useState(parseHash());
  const [ws, setWs] = useState(() => store.get("sww_ws") || "admin");
  const [clubs, setClubs] = useState([]);
  const [menu, setMenu] = useState(null);       // "ws" | "me" | null
  const [search, setSearch] = useState(false);
  const [clubQ, setClubQ] = useState("");
  const inst = useInstall();
  const [guide, setGuide] = useState(false);

  const logoutLocal = useCallback(() => { setToken(null); setUser(null); }, []);
  useEffect(() => { setUnauthorizedHandler(logoutLocal); }, [logoutLocal]);
  const [bootErr, setBootErr] = useState(false);
  const boot = useCallback(() => {
    if (!hasToken()) { setBooting(false); return; }
    setBooting(true); setBootErr(false);
    api("auth/me").then(setUser)
      // only a rejected login logs out; no connection keeps you logged in and retries
      .catch((e) => { if (e.status === 401 || e.status === 403) setToken(null); else setBootErr(true); })
      .finally(() => setBooting(false));
  }, []);
  useEffect(() => { boot(); }, [boot]);
  useEffect(() => {
    if (!bootErr) return;
    window.addEventListener("online", boot);
    return () => window.removeEventListener("online", boot);
  }, [bootErr, boot]);
  useEffect(() => {
    const f = () => setRoute(parseHash());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  const refreshClubs = useCallback(() => api("clubs").then(setClubs).catch(() => {}), []);
  useEffect(() => {
    if (user && user.role === "ADMIN" && !user.must_change_password) refreshClubs();
  }, [user, refreshClubs]);
  useEffect(() => {
    const k = (e) => {
      if (e.key === "/" && user && !search && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); setSearch(true); }
      if (e.key === "Escape") { setSearch(false); setMenu(null); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [user, search]);

  useEffect(() => {
    if (!user || user.must_change_password || user.hide_guide) return;
    let seen = false;
    try { seen = sessionStorage.getItem("guide.seen." + user.id) === "1"; } catch { /* storage off */ }
    if (seen) return;
    const t = setTimeout(() => setGuide(true), 900);
    return () => clearTimeout(t);
  }, [user]);
  const closeGuide = useCallback((dontShow) => {
    setGuide(false);
    try { sessionStorage.setItem("guide.seen." + (user && user.id), "1"); } catch { /* storage off */ }
    if (dontShow) setUser((u) => ({ ...u, hide_guide: true }));
  }, [user]);
  const go = useCallback((name, arg) => {
    const h = name + (arg != null && arg !== "" ? "/" + encodeURIComponent(arg) : "");
    window.location.hash = h;
  }, []);
  useLayoutEffect(() => {        // every page switch starts at the top, after the new page is on screen
    const m = document.querySelector(".main"); if (m) m.scrollTop = 0;
    window.scrollTo(0, 0);
  }, [route.name, route.arg]);
  const back = useCallback(() => { if (window.history.length > 1) window.history.back(); else go(""); }, [go]);

  if (booting) return <div className="app"><Splash /></div>;
  if (bootErr && !user) return (
    <div className="app"><PwaBar loggedIn={false} /><div className="offline-screen">
      <img src="/logo.png" alt="" width="72" height="72" />
      <h1 className="pg">You're offline</h1>
      <p className="muted">Shreyas Training System needs the internet to show live coupon and customer data. You're still logged in, and it will open by itself when the connection is back.</p>
      <button className="btn" style={{ width: "auto" }} onClick={boot}>Try again</button>
    </div></div>
  );
  if (!user) {
    return (
      <div className="app"><PwaBar loggedIn={false} /><Login onLogin={(u) => {
        // One login for everyone. A Super Admin returns to the workspace they used last (Admin console the first time).
        // Opened from a home-screen shortcut (e.g. #desk)? keep that page.
        setUser(u); if (!CLUB_PAGES[route.name] || ADMIN_PAGES[route.name]) go("");
      }} /></div>
    );
  }
  if (user.must_change_password) {
    return <div className="app"><ChangePassword forced user={user} onDone={(u) => setUser(u)} onLogout={logoutLocal} /></div>;
  }

  const role = user.role, isAdmin = role === "ADMIN";
  const owned = user.owned_clubs || [];
  // Club Owners and Supervisors always work in their own club. The Super Admin picks a workspace.
  let curWs = isAdmin ? (ws === "admin" || clubs.some((c) => String(c.id) === ws) || owned.some((c) => String(c.id) === ws) ? ws : "admin") : String(user.club);
  if (isAdmin && curWs === "admin" && owned.length && CLUB_PAGES[route.name] && !ADMIN_PAGES[route.name]) curWs = String(owned[0].id);   // home-screen shortcut
  const inClub = curWs !== "admin";
  const club = inClub ? curWs : "";
  const clubRec = isAdmin ? (clubs.find((c) => String(c.id) === club) || owned.find((c) => String(c.id) === club)) : { id: user.club, name: user.club_name };
  const clubName = clubRec ? clubRec.name : "";
  const mine = owned.some((c) => String(c.id) === club);
  const switchWs = (to) => { setWs(to); store.set("sww_ws", to); setMenu(null); setClubQ(""); go(""); };
  const ctx = { user, role, isAdmin, inClub, club, clubName, clubs, go, back, refreshClubs, setUser, switchWs, mine, openSearch: () => setSearch(true) };

  const pages = inClub ? CLUB_PAGES : ADMIN_PAGES;
  const def = inClub ? "home" : "overview";
  let name = pages[route.name] ? route.name : def;
  if (role === "SUPERVISOR" && name === "tree") name = def;
  const [, Page] = pages[name];

  const nav = inClub
    ? [["home", "Home", "home"], ["desk", "Coupon desk", "desk"], ["customers", "Customers", "users"], ["referrals", "Referrals", "ref"],
       ["trials", "Programs", "trial"], ["coaches", "Coaches", "coach"]]
    : [["overview", "Overview", "home"], ["clubs", "Clubs", "clubs"], ["coupons", "Coupons", "coupon"], ["users", "Users", "users"], ["resets", "Resets", "key"],
       ["import", "Import", "upload"], ["audit", "Activity", "log"]];
  const sideMore = inClub ? (role !== "SUPERVISOR" ? [["tree", "Referral trees", "tree"], ["past", "Past records", "history"]] : []) : [];
  const tabs = inClub ? [...nav.filter((n) => n[0] !== "coaches" && n[0] !== "desk"), ["more", "More", "grid"]]   // phone: desk is on Home
    : [...nav.filter((n) => ["overview", "clubs", "coupons", "users"].includes(n[0])), ["more", "More", "grid"]];
  const rootOf = { club: "clubs", allocate: "coupons", customer: "customers", cvc: "trials", weekly: "trials", password: "" };
  const active = rootOf[name] !== undefined ? rootOf[name] : name;
  const inTabs = tabs.some((n) => n[0] === active) || active === "desk";
  const isOn = (k, list) => active === k || (list === tabs && active === "desk" && k === "home") || (list === tabs && k === "more" && !inTabs && active !== "");
  const navBtns = (list) => list.map(([k, label, ic]) => (
    <button key={k} data-tour={"nav-" + k} className={"navb" + (isOn(k, list) ? " on" : "")} onClick={() => go(k)}>
      <Icon name={ic} size={20} /><span>{label}</span>
    </button>
  ));

  const otherClubs = clubs.filter((c) => c.is_active && !owned.some((o) => o.id === c.id) && (!clubQ || (c.name + c.city).toLowerCase().includes(clubQ.toLowerCase())));
  const wsLabel = inClub
    ? <><span className={"dot " + (mine || !isAdmin ? "club" : "other")}>{initials(clubName)}</span><span className="t"><b>{clubName || "Club"}</b><i>{!isAdmin ? (role === "OWNER" ? "Club Owner" : "Supervisor") : mine ? "You are the Owner" : "Super Admin view"}</i></span></>
    : <><span className="dot admin">SA</span><span className="t"><b>Admin console</b><i>All {clubs.length} clubs</i></span></>;

  return (
    <div className="app">
      <header className="top">
        <div className="logo"><img src="/logo.png" alt="Shreyas Wellness World" width="34" height="34" /><span>SHREYAS</span></div>
        {isAdmin
          ? <button className="ws" data-tour="workspace" aria-haspopup="menu" aria-expanded={menu === "ws"} onClick={() => setMenu(menu === "ws" ? null : "ws")}>{wsLabel}<Icon name="down" size={16} /></button>
          : <div className="ws static">{wsLabel}</div>}
        <div className="sp" />
        <button className="sbtn" data-tour="search" onClick={() => setSearch(true)} aria-label="Search customers, referrals and coaches"><Icon name="search" size={18} /><span className="lbl2">Search customers, referrals, coaches</span><kbd>/</kbd></button>
        <button className="avatar" data-tour="account" aria-label="Account" aria-haspopup="menu" onClick={() => setMenu(menu === "me" ? null : "me")}>{initials(user.first_name ? user.first_name + " " + user.last_name : user.username)}</button>
      </header>
      {menu === "ws" && (
        <div className="menu left" role="menu">
          <div className="h">Workspace</div>
          <button className={curWs === "admin" ? "on" : ""} onClick={() => switchWs("admin")}><span className="dot admin" style={{ width: 30, height: 30, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 600 }}>SA</span><span className="t"><b>Admin console</b><i>Every club, coupons, logins</i></span></button>
          {owned.length > 0 && <div className="h">My club{owned.length > 1 ? "s" : ""}</div>}
          {owned.map((c) => (
            <button key={c.id} className={curWs === String(c.id) ? "on" : ""} onClick={() => switchWs(String(c.id))}><span className="dot club" style={{ width: 30, height: 30, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 600 }}>{initials(c.name)}</span><span className="t"><b>{c.name}</b><i>You are the Owner</i></span></button>
          ))}
          <div className="h">Work in another club</div>
          {clubs.filter((c) => c.is_active).length > 6 && <input className="inp" placeholder="Find a club" value={clubQ} onChange={(e) => setClubQ(e.target.value)} aria-label="Find a club" />}
          {otherClubs.slice(0, 30).map((c) => (
            <button key={c.id} className={curWs === String(c.id) ? "on" : ""} onClick={() => switchWs(String(c.id))}><span className="dot other" style={{ width: 30, height: 30, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 600 }}>{initials(c.name)}</span><span className="t"><b>{c.name}</b><i>{c.city}{c.owner ? " · " + c.owner : ""}</i></span></button>
          ))}
          {owned.length === 0 && <p className="muted" style={{ padding: "6px 10px 10px" }}>Run a club yourself? Open it in Clubs and choose "I run this club".</p>}
        </div>
      )}
      {menu === "me" && (
        <div className="menu right" role="menu">
          <div className="h">{user.first_name || user.username}</div>
          <div className="menu-lang"><span>Language</span><LangSwitch /></div>
          {inst.mode && <button onClick={() => { setMenu(null); inst.install(); }}><Icon name="download" size={18} /><span className="t"><b>Install app</b><i>{inst.mode === "ios" ? "Add to your Home Screen" : "On this device"}</i></span></button>}
          <button onClick={() => { setMenu(null); go(""); setTimeout(() => setGuide(true), 300); }}><Icon name="star" size={18} /><span className="t"><b>Show guide</b><i>Where things are and how to use them</i></span></button>
          <button onClick={() => { setMenu(null); go("password"); }}><Icon name="key" size={18} /><span className="t"><b>Change password</b></span></button>
          <button onClick={() => { setMenu(null); api("auth/logout", { method: "POST" }).catch(() => {}); logoutLocal(); }}><Icon name="out" size={18} /><span className="t"><b>Log out</b></span></button>
        </div>
      )}
      {menu && <div style={{ position: "absolute", inset: "64px 0 0", zIndex: 30 }} onClick={() => setMenu(null)} />}
      <div className="body">
        <nav className="side" aria-label="Main">
          {navBtns(nav)}
          {sideMore.length > 0 && <><p className="sub">More</p>{navBtns(sideMore)}</>}
        </nav>
        <main className="main"><div className="content">
          {!SELF_TITLED.includes(name) && (
            <div className="head"><div>
              {["club", "customer", "allocate", "password"].includes(name) && <button className="linkbtn" onClick={back} style={{ display: "flex", alignItems: "center", gap: 4 }}><Icon name="back" size={16} />Back</button>}
              <p className="eyebrow">{inClub ? clubName : "Admin console"}</p><h1 className="pg">{pages[name][0]}</h1>
            </div></div>
          )}
          <div className="page-in" key={name + (route.arg || "") + curWs}>
            <Page ctx={ctx} arg={route.arg} user={user} onDone={() => back()} />
          </div>
        </div></main>
      </div>
      <nav className="tabs" aria-label="Main">{navBtns(tabs)}</nav>
      {search && <SearchOverlay ctx={ctx} onClose={() => setSearch(false)} />}
      <PwaBar loggedIn />
      {guide && <Guide steps={guideSteps(inClub)} onClose={closeGuide} start={() => go("")} />}
      {inst.help}
    </div>
  );
}
