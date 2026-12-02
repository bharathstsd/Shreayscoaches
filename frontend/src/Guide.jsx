// Step-by-step guide shown after login. It highlights one thing at a time; on "tap" steps the user makes the
// tap themselves (everything else is blocked), on the others they read and press Next.
// It comes back on every new session until the user ticks "Don't show this guide again".
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { api } from "./api";

const tour = (sel) => `[data-tour="${sel}"]`;

// ---------------------------------------------------------------------------------------------- the steps
const CLUB_STEPS = [
  { title: "Welcome to Shreyas Training System", body: "This short guide shows where everything is. You do the taps yourself, so it takes about a minute. You can skip it any time." },
  { target: tour("desk"), title: "Coupon desk", body: "Type the number on the coupon in front of you and tap Go. The desk shows only what's next: give the coupon, register the friend, record Day 1 and Day 2, or start the trial." },
  { target: tour("today"), title: "Today", body: "Everyone who needs something today: Day 2 visits, trial days, people ready for CVC and weekly check-ups. Tap Open next to a name to do it.", optional: true },
  { target: tour("nav-customers"), action: "tap", title: "Customers", body: "Tap Customers to see everyone in your club." },
  { target: tour("new-customer"), title: "Add a customer", body: "Every new person starts here. Fill in name and mobile, then choose how they came: walk-in, invitation coupon, referred from outside or other." },
  { target: tour("stage-Action"), action: "tap", title: "Needs action today", body: "Tap this to see only the people you need to do something for today. Each row shows the next step." },
  { target: tour("nav-trials"), action: "tap", title: "Programs", body: "Tap Programs: 3-day trials, CVC membership and weekly results." },
  { target: tour("prog-trials"), title: "3-day trials", body: "Mark Day 1, Day 2 and Day 3 when the person attends: one day per date, in order. After Day 3 they're ready for CVC." },
  { target: tour("prog-cvc"), action: "tap", title: "CVC membership", body: "Tap CVC membership. It lists people who finished the trial; pick one, choose the start date and convert. Then give them their CVC coupon." },
  { target: tour("prog-weekly"), action: "tap", title: "Weekly results", body: "Tap Weekly results. Mark each member's check-up done; the Club Owner can then give a Weekly Results coupon in one tap." },
  { target: tour("nav-referrals"), action: "tap", title: "Referrals", body: "Tap Referrals: every coupon given out, who used it and how far each friend got." },
  { target: tour("search"), title: "Search", body: "Find anyone fast: a name, part of a mobile number, a coupon number like #35, or a Herbalife ID." },
  { target: tour("account"), title: "Your account", body: "Change the language (English / తెలుగు), install the app on your phone, change your password, or open this guide again." },
  { final: true, title: "You're all set", body: "Start at the Coupon desk on Home whenever a customer is in front of you. You can open this guide again from your account menu." },
];

const ADMIN_STEPS = [
  { title: "Welcome to Shreyas Training System", body: "This short guide shows where everything is in the Admin console. You do the taps yourself, so it takes about a minute. You can skip it any time." },
  { target: tour("workspace"), title: "Admin console or a club", body: "Switch here between the Admin console (all clubs) and a single club, for example to work at a club's coupon desk." },
  { target: tour("signals"), title: "Needs attention", body: "Clubs running low on coupons, clubs that went quiet, clubs not started and password resets. Tap a club name to deal with it.", optional: true },
  { target: tour("leaderboard"), title: "Club leaderboard", body: "How each club is doing: friends visited, trial → CVC conversion and coupon stock (green good, gold low, red empty). Tap a club to open it.", optional: true },
  { target: tour("nav-clubs"), action: "tap", title: "Clubs", body: "Tap Clubs." },
  { target: tour("club-actions"), title: "Add clubs", body: "Add a club with its Club Owner here, or bring many in at once with Import from Excel." },
  { target: tour("nav-coupons"), action: "tap", title: "Coupons", body: "Tap Coupons." },
  { target: tour("coupon-actions"), title: "Print batches and ranges", body: "First add a print batch (the numbers on the printed leaflets), then allocate a range of numbers to each club." },
  { target: tour("coupon-numbers"), action: "tap", title: "Coupon numbers", body: "Tap Coupon numbers to see every coupon: pick a batch or a club, filter by status, and give an unused coupon to another customer." },
  { target: tour("nav-users"), action: "tap", title: "Users", body: "Tap Users." },
  { target: tour("add-user"), title: "Logins", body: "Add Super Admins and Club Owners, and reset a password when someone forgets it.", optional: true },
  { target: tour("search"), title: "Search", body: "Search customers, coupons and coaches across every club." },
  { target: tour("account"), title: "Your account", body: "Change the language, install the app, change your password, or open this guide again." },
  { final: true, title: "You're all set", body: "Check Needs attention on the Overview each day. To work inside a club, switch to it from the top-left. You can open this guide again from your account menu." },
];

export const guideSteps = (inClub) => (inClub ? CLUB_STEPS : ADMIN_STEPS);

// the visible element for a selector (sidebar on laptops, bottom tabs on phones)
function findVisible(sel) {
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden") return el;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------- component
export function Guide({ steps, onClose, start }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  const [missing, setMissing] = useState(false);
  const [hide, setHide] = useState(false);
  const [busy, setBusy] = useState(false);
  const elRef = useRef(null);
  const step = steps[i];

  useEffect(() => { start && start(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  // find the target (it may appear a moment after a tap changes the page)
  useEffect(() => {
    setRect(null); setMissing(false); elRef.current = null;
    if (!step.target) return;
    let tries = 0, scrolled = false;
    const t = setInterval(() => {
      const el = findVisible(step.target);
      if (el) {
        if (!scrolled) { el.scrollIntoView({ block: "center", behavior: "smooth" }); scrolled = true; }
        elRef.current = el; setRect(el.getBoundingClientRect()); setMissing(false);
      } else if (++tries > 12) {
        if (step.optional) { clearInterval(t); setI((x) => Math.min(x + 1, steps.length - 1)); }
        else setMissing(true);
      }
    }, 150);
    return () => clearInterval(t);
  }, [i]);   // eslint-disable-line react-hooks/exhaustive-deps

  // "tap" steps: move on when the user taps the highlighted thing
  useEffect(() => {
    if (step.action !== "tap") return;
    const f = (e) => { if (e.target.closest && e.target.closest(step.target)) setTimeout(() => setI((x) => x + 1), 450); };
    document.addEventListener("click", f, true);
    return () => document.removeEventListener("click", f, true);
  }, [i]);   // eslint-disable-line react-hooks/exhaustive-deps

  const finish = useCallback(async (dontShow) => {
    setBusy(true);
    if (dontShow) await api("auth/guide", { method: "POST", body: { hide: true } }).catch(() => {});
    setBusy(false);
    onClose(dontShow);
  }, [onClose]);

  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") finish(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [finish]);

  const pad = 8;
  const hole = rect && { x: rect.left - pad, y: rect.top - pad, w: rect.width + pad * 2, h: rect.height + pad * 2 };
  const vw = window.innerWidth, vh = window.innerHeight;
  const tap = step.action === "tap" && hole;
  // card placement: below the target if there's room, otherwise above; centred when there's no target
  let cardStyle = {};
  if (hole && vw >= 700 && hole.w < 420 && hole.h < 160 && vw - (hole.x + hole.w) > 380) {
    // room on the right (e.g. a sidebar item): sit beside it
    cardStyle = { left: hole.x + hole.w + 14, top: Math.min(Math.max(12, hole.y - 10), vh - 250), width: 340 };
  } else if (hole) {
    const below = hole.y + hole.h + 12, cardH = 230;
    const top = below + cardH < vh ? below : Math.max(12, hole.y - cardH - 12);
    const left = Math.min(Math.max(12, hole.x + hole.w / 2 - 170), vw - 352);
    cardStyle = vw < 520 ? { left: 12, right: 12, top } : { left: Math.max(12, left), top, width: 340 };
  }
  const isFirst = i === 0, isLast = !!step.final;
  return (
    <div className="guide" role="dialog" aria-modal="true" aria-label="Guide">
      {/* dim everything except the hole; the hole lets taps through only on "tap" steps */}
      {hole ? <>
        <div className="g-dim" style={{ left: 0, top: 0, right: 0, height: Math.max(0, hole.y) }} />
        <div className="g-dim" style={{ left: 0, top: hole.y + hole.h, right: 0, bottom: 0 }} />
        <div className="g-dim" style={{ left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h }} />
        <div className="g-dim" style={{ left: hole.x + hole.w, top: hole.y, right: 0, height: hole.h }} />
        <div className={"g-ring" + (tap ? " tap" : "")} style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />
        {!tap && <div className="g-block" style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />}
      </> : <div className="g-dim" style={{ inset: 0 }} />}

      <div className={"g-card" + (hole ? "" : " center")} style={cardStyle}>
        <div className="g-top">
          <span className="g-n">{step.final || isFirst ? "" : `${i} / ${steps.length - 2}`}</span>
          {!isLast && <button className="g-x" aria-label="Close guide" onClick={() => finish(false)}>✕</button>}
        </div>
        <h3>{step.title}</h3>
        <p>{step.body}</p>
        {missing && <p className="g-miss">Can't see it on this screen. Press Next to carry on.</p>}
        {tap && !missing && <p className="g-hint"><span className="g-dot" />Tap the highlighted button</p>}
        {isLast && (
          <label className="g-check"><input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} />Don't show this guide again</label>
        )}
        <div className="g-btns">
          {isFirst ? <>
            <button className="linkbtn" disabled={busy} onClick={() => finish(true)}>Don't show again</button>
            <span style={{ flex: 1 }} />
            <button className="btn ghost sm" onClick={() => finish(false)}>Skip for now</button>
            <button className="btn sm" onClick={() => setI(1)}>Start</button>
          </> : isLast ? <>
            <button className="btn ghost sm" onClick={() => setI(i - 1)}>Back</button>
            <span style={{ flex: 1 }} />
            <button className="btn sm" disabled={busy} onClick={() => finish(hide)}>Finish</button>
          </> : <>
            <button className="btn ghost sm" onClick={() => setI(i - 1)}>Back</button>
            <span style={{ flex: 1 }} />
            {(!tap || missing) && <button className="btn sm" onClick={() => setI(i + 1)}>Next</button>}
          </>}
        </div>
      </div>
    </div>
  );
}

// keeps the highlight glued to its target while the page scrolls or resizes
export function useGuideTick() {
  const [, set] = useState(0);
  useLayoutEffect(() => {
    let raf = 0;
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => set((x) => x + 1)); };
    window.addEventListener("resize", f); window.addEventListener("scroll", f, true);
    return () => { window.removeEventListener("resize", f); window.removeEventListener("scroll", f, true); };
  }, []);
}
