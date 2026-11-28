/* YukiTube for Android: relays between the page bridge (agent-core.js +
 * agent-main.js, the desktop extension's, in the page's world) and the app,
 * through GeckoView's native messaging. */
(() => {
  // YouTube's cookie banner (EU): "Reject all", as the cookie it would set.
  const noBanner = "SOCS=CAI; domain=.youtube.com; path=/; max-age=34560000; secure; samesite=lax";
  if (location.hostname === "consent.youtube.com") {
    document.cookie = noBanner;
    let to = "https://www.youtube.com/";
    try {
      const c = new URL(location.href).searchParams.get("continue");
      if (c && new URL(c).hostname === "www.youtube.com") to = c;
    } catch (e) {}
    location.replace(to);
    return;
  }
  if (!/(^|;\s*)SOCS=/.test(document.cookie)) document.cookie = noBanner;

  let port = null;
  const queue = [];
  const connect = () => {
    try {
      port = browser.runtime.connectNative("yukitube");
    } catch (e) {
      port = null;
      setTimeout(connect, 1000);
      return;
    }
    port.onMessage.addListener((msg) => window.postMessage({ __yukitube: "down", msg }, location.origin));
    port.onDisconnect.addListener(() => { port = null; setTimeout(connect, 1000); });
    queue.splice(0).forEach((m) => port.postMessage(m));
  };
  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data || e.data.__yukitube !== "up") return;
    const msg = e.data.msg;
    if (port) { try { port.postMessage(msg); return; } catch (err) { port = null; } }
    queue.push(msg);
    if (queue.length > 30) queue.splice(0, queue.length - 30);
  });
  connect();
})();
