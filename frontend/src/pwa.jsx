// Installable app: install prompt (Android / desktop Chrome / Edge), iPhone "Add to Home Screen" help,
// "new version ready" prompt, and an offline banner.
import { useEffect, useState, useSyncExternalStore } from "react";
import { registerSW } from "virtual:pwa-register";
import { Icon, Sheet } from "./ui";

// ---- shared state (outside React so the install event is never missed) ----
const state = { prompt: null, needRefresh: false, online: typeof navigator === "undefined" ? true : navigator.onLine, installed: false };
const subs = new Set();
const emit = () => { snap = { ...state }; subs.forEach((f) => f()); };
let snap = { ...state };
let updateSW = () => {};

export function initPwa() {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); state.prompt = e; emit(); });
  window.addEventListener("appinstalled", () => { state.prompt = null; state.installed = true; emit(); });
  window.addEventListener("online", () => { state.online = true; emit(); });
  window.addEventListener("offline", () => { state.online = false; emit(); });
  if (!("serviceWorker" in navigator)) return;
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() { state.needRefresh = true; emit(); },
    onRegisteredSW(url, reg) {
      if (!reg) return;
      // look for a new version every 30 minutes and whenever the app comes back to the front
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    },
  });
}

const usePwaState = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => snap);

export const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* off */ } } };

// Can this device install the app right now? ("prompt" = one-tap, "ios" = show steps, null = no / already installed)
export function useInstall() {
  const s = usePwaState();
  const [iosHelp, setIosHelp] = useState(false);
  const mode = isStandalone() || s.installed ? null : s.prompt ? "prompt" : isIOS() ? "ios" : null;
  const install = async () => {
    if (mode === "ios") return setIosHelp(true);
    if (!s.prompt) return;
    s.prompt.prompt();
    const choice = await s.prompt.userChoice.catch(() => null);
    state.prompt = null;
    if (choice && choice.outcome === "accepted") state.installed = true;
    emit();
  };
  const help = iosHelp ? <IosHelp onClose={() => setIosHelp(false)} /> : null;
  return { mode, install, help };
}

function IosHelp({ onClose }) {
  return (
    <Sheet title="Add to your Home Screen" onClose={onClose}>
      <ol className="ios-steps">
        <li><span className="n">1</span><span>Open this page in <b>Safari</b>.</span></li>
        <li><span className="n">2</span><span>Tap the <b>Share</b> button <Icon name="share" size={18} /> at the bottom of the screen.</span></li>
        <li><span className="n">3</span><span>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</span></li>
      </ol>
      <p className="muted" style={{ margin: 0 }}>Shreyas Training System then opens full screen from its own icon, like any other app.</p>
      <button className="btn" onClick={onClose}>Got it</button>
    </Sheet>
  );
}

// Banners: offline, new version, and a one-time "install on this phone" suggestion.
export function PwaBar({ loggedIn }) {
  const s = usePwaState();
  const { mode, install, help } = useInstall();
  const [hideInstall, setHideInstall] = useState(() => Number(ls.get("pwa.install.hide") || 0) > Date.now());
  const [phone, setPhone] = useState(() => window.matchMedia("(max-width: 900px)").matches);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 900px)"); const f = () => setPhone(m.matches);
    m.addEventListener ? m.addEventListener("change", f) : m.addListener(f);
    return () => (m.removeEventListener ? m.removeEventListener("change", f) : m.removeListener(f));
  }, []);
  const later = () => { ls.set("pwa.install.hide", String(Date.now() + 14 * 864e5)); setHideInstall(true); };
  return (
    <>
      {!s.online && <div className="pwa-off" role="status"><Icon name="alert" size={16} />You're offline. Nothing can be saved until the connection is back.</div>}
      {s.needRefresh && (
        <div className="pwa-toast" role="status">
          <span><b>A new version is ready.</b><br /><span className="muted">Finish what you're typing, then update.</span></span>
          <button className="btn sm" style={{ width: "auto" }} onClick={() => updateSW(true)}>Update now</button>
        </div>
      )}
      {!s.needRefresh && loggedIn && phone && mode && !hideInstall && !help && (
        <div className="pwa-toast install" role="status">
          <img src="/icon-192.png" alt="" width="40" height="40" />
          <span><b>Install Shreyas Training System</b><br /><span className="muted">Opens from your home screen, full screen.</span></span>
          <span className="acts"><button className="btn ghost sm" style={{ width: "auto" }} onClick={later}>Later</button><button className="btn sm" style={{ width: "auto" }} onClick={install}>Install</button></span>
        </div>
      )}
      {help}
    </>
  );
}
