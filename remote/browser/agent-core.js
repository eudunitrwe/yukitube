/* YukiTube bridge agent — runs inside the YouTube page.
 * Reads the player state and executes commands sent by the YukiTube remote.
 * Shared by the browser extension and the userscript. */
function createYukiAgent(send, sendFrame) {
  "use strict";
  const isMusic = location.hostname === "music.youtube.com";
  // Inside a userscript manager's sandbox (Violentmonkey in Firefox), the
  // page's own objects (the player API, ytcfg) are reachable only through
  // unsafeWindow. YouTube ignores scripted video.play()/pause() and clicks,
  // so the player API is the only reliable way to control it.
  const pageWin =
    (typeof unsafeWindow !== "undefined" && unsafeWindow) || window.wrappedJSObject || window;
  // Objects handed to the page must be built in the page's own world, or it
  // cannot read them.
  const toPage = (o) => (pageWin !== window && pageWin.JSON ? pageWin.JSON.parse(JSON.stringify(o)) : o);
  // true when YouTube's own JS objects are reachable.
  const mainWorld = typeof pageWin.ytcfg !== "undefined";
  const $ = (s) => document.querySelector(s);
  const player = () => pageWin.document.getElementById("movie_player");
  const video = () =>
    document.querySelector("#movie_player video") ||
    document.querySelector("video.html5-main-video") ||
    document.querySelector("video");
  const visible = (el) => !!el && el.offsetParent !== null && getComputedStyle(el).display !== "none";
  const call = (fn, ...a) => {
    const p = player();
    try { if (p && typeof p[fn] === "function") return { ok: true, v: p[fn](...a) }; } catch (e) {}
    return { ok: false };
  };

  let lastPlayed = 0;
  let lastSig = "";
  let lastSent = 0;

  function videoId() {
    const d = call("getVideoData");
    if (d.ok && d.v && d.v.video_id) return d.v.video_id;
    const u = new URL(location.href);
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    const m = location.pathname.match(/^\/(?:shorts|live)\/([\w-]{6,})/);
    return m ? m[1] : "";
  }

  function meta() {
    let title = "", author = "", art = "";
    const d = call("getVideoData");
    if (d.ok && d.v) { title = d.v.title || ""; author = d.v.author || ""; }
    try {
      const ms = navigator.mediaSession && navigator.mediaSession.metadata;
      if (ms) {
        if (!title) title = ms.title || "";
        if (!author) author = ms.artist || "";
        if (ms.artwork && ms.artwork.length) art = ms.artwork[ms.artwork.length - 1].src || "";
      }
    } catch (e) {}
    if (!title) title = document.title.replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube( Music)?$/, "");
    return { title, author, art };
  }

  function likeButton() {
    return (
      $("ytd-watch-metadata like-button-view-model button") ||
      $("#segmented-like-button button") ||
      $("ytd-menu-renderer #top-level-buttons-computed button[aria-pressed]") ||
      $("ytmusic-like-button-renderer #button-shape-like button") ||
      $("ytmusic-like-button-renderer .like")
    );
  }

  // Whether YouTube is signed in to a Google account (null: cannot tell
  // yet), and the account's avatar for the remote's account button.
  function account() {
    let loggedIn = null;
    try {
      const v = pageWin.ytcfg && typeof pageWin.ytcfg.get === "function" ? pageWin.ytcfg.get("LOGGED_IN") : undefined;
      if (typeof v === "boolean") loggedIn = v;
    } catch (e) {}
    const avatar = $("#avatar-btn img, ytmusic-settings-button img, ytd-topbar-menu-button-renderer img#img");
    if (loggedIn === null) {
      if (avatar) loggedIn = true;
      else if ($('a[href*="accounts.google.com/ServiceLogin"], a[href*="accounts.google.com/v3/signin"]')) loggedIn = false;
    }
    return { loggedIn, avatar: loggedIn && avatar && /^https:/.test(avatar.src || "") ? avatar.src : "" };
  }

  // ------------------------------------------------------------- up next
  // A song of the playlist beside the player (a playlist or a Mix).
  function panelItem(e) {
    const a = e.querySelector("a#wc-endpoint") || e.querySelector("a[href*='watch']");
    let id = "";
    try { id = new URL(a.href, location.href).searchParams.get("v") || ""; } catch (err) {}
    const t = (sel) => ((e.querySelector(sel) || {}).textContent || "").trim();
    return { id, title: t("#video-title"), channel: t("#byline"),
      duration: t("badge-shape") || t("#time-status #text"), views: "" };
  }

  function panelItems() {
    const seen = new Set(), out = [];
    let index = -1;
    for (const e of document.querySelectorAll("ytd-playlist-panel-renderer#playlist ytd-playlist-panel-video-renderer")) {
      const it = panelItem(e);
      if (!it.id || seen.has(it.id)) continue;
      seen.add(it.id);
      if (e.hasAttribute("selected") && index < 0) index = out.length;
      out.push(it);
    }
    return { items: out, index };
  }

  const listId = () => { try { return new URL(location.href).searchParams.get("list") || ""; } catch (e) { return ""; } };
  const autoplayOn = () => {
    const b = $(".ytp-autonav-toggle-button");
    return !b || b.getAttribute("aria-checked") !== "false";
  };

  // What plays after this one: the next song of the playlist, or the video
  // YouTube's autoplay picked (YouTube's own Next button knows both).
  function nextInfo() {
    if (isMusic) return null;
    const b = $(".ytp-next-button");
    const href = b && b.getAttribute("href");
    if (!href) return null;
    const list = listId();
    if (!list && !autoplayOn()) return null;
    let id = "";
    try { id = new URL(href, location.href).searchParams.get("v") || ""; } catch (e) {}
    if (!id || id === videoId()) return null;
    let channel = "";
    if (list) {
      const p = panelItems();
      const it = p.items.find((x) => x.id === id);
      if (it) channel = it.channel;
    }
    return { id, title: b.getAttribute("data-tooltip-text") || "", channel,
      duration: b.getAttribute("data-duration") || "", views: "" };
  }

  // The queue: the playlist's songs (with the one playing now), or this
  // video, the autoplay one and YouTube's suggestions after it.
  async function queue(reqId) {
    let items = [], index = -1, error = "";
    const list = listId();
    try {
      if (isMusic) throw new Error("queue only from www.youtube.com");
      const cur = videoId();
      if (list) {
        const p = panelItems();
        items = p.items; index = p.index;
        if (!items.length) {
          items = await playlistVideos(list, 200, cur);
          index = items.findIndex((x) => x.id === cur);
        }
      } else if (cur) {
        const m = meta();
        items = [{ id: cur, title: m.title, channel: m.author, duration: "", views: "" }];
        index = 0;
        const nx = nextInfo();
        if (nx) items.push(Object.assign(nx, { upNext: true }));
        let rel = [];
        try { rel = await pageVideos("/watch?v=" + encodeURIComponent(cur), 25); } catch (e) {}
        for (const v of rel) if (!items.some((x) => x.id === v.id)) items.push(v);
      }
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "queue", reqId, items: items.slice(0, 200), index, list, auto: autoplayOn(), error });
  }

  function state() {
    const v = video();
    const m = meta();
    const id = videoId();
    let volume = 100, muted = false;
    const gv = call("getVolume"), gm = call("isMuted");
    if (gv.ok && typeof gv.v === "number") volume = gv.v; else if (v) volume = Math.round(v.volume * 100);
    if (gm.ok && typeof gm.v === "boolean") muted = gm.v; else if (v) muted = v.muted;
    const lb = likeButton();
    const nextBtn = $(".ytp-next-button");
    const prevBtn = $(".ytp-prev-button");
    const dur = v && isFinite(v.duration) ? v.duration : 0;
    const paused = v ? v.paused || v.ended : true;
    if (!paused) lastPlayed = Date.now();
    return {
      id,
      title: m.title,
      channel: m.author,
      art: m.art,
      duration: dur,
      time: v ? v.currentTime : 0,
      paused,
      hasVideo: !!v && !!id,
      volume,
      muted,
      rate: v ? v.playbackRate : 1,
      loop: v ? v.loop : false,
      ad: !!$("#movie_player.ad-showing"),
      liked: lb ? lb.getAttribute("aria-pressed") === "true" : null,
      hasNext: isMusic || visible(nextBtn) || !!id,
      hasPrev: visible(prevBtn),
      lastPlayed,
      account: account(),
      quality: quality(),
      qualities: qualities(),
      fps60: fps60(),
      next: nextInfo(),
      list: listId(),
      host: location.hostname,
      url: location.href,
      ua: navigator.userAgent,
      brands: ((navigator.userAgentData && navigator.userAgentData.brands) || []).map((b) => b.brand).join(","),
      brave: !!navigator.brave,
      world: mainWorld ? (pageWin !== window ? "sandbox+page" : "page") : "sandbox",
    };
  }

  function push(force) {
    const s = state();
    const sig = [s.id, s.next && s.next.id, s.list, s.title, s.paused, Math.floor(s.time), s.volume, s.muted, s.rate, s.loop, s.ad, s.liked, s.duration, s.quality, s.qualities.join(",")].join("|");
    const now = Date.now();
    if (force || sig !== lastSig || now - lastSent > 2500) {
      lastSig = sig;
      lastSent = now;
      send({ type: "state", state: s });
    }
  }

  function navigate(id, t, list, index, checked) {
    const url = "/watch?v=" + encodeURIComponent(id) + (t ? "&t=" + Math.floor(t) + "s" : "") +
      (list ? "&list=" + encodeURIComponent(list) + (index ? "&index=" + (index + 1) : "") : "") +
      (checked ? "&rco=1" : "");
    // contentCheckOk / racyCheckOk: what YouTube's "I understand and wish to
    // proceed" sends; with them a video behind a content warning just plays.
    const watchEndpoint = { videoId: id, contentCheckOk: true, racyCheckOk: true };
    if (list) { watchEndpoint.playlistId = list; if (index) watchEndpoint.index = index; }
    if (!isMusic && mainWorld) {
      const app = $("ytd-app");
      if (app) {
        try {
          const Ev = pageWin.CustomEvent || CustomEvent;
          app.dispatchEvent(new Ev("yt-navigate", toPage({
            bubbles: true,
            detail: {
              endpoint: {
                commandMetadata: { webCommandMetadata: { url, webPageType: "WEB_PAGE_TYPE_WATCH", rootVe: 3832 } },
                watchEndpoint,
              },
            },
          })));
          // if the SPA navigation did not happen, fall back to a full load
          setTimeout(() => {
            if (videoId() !== id || (list && new URL(location.href).searchParams.get("list") !== list) ||
                (checked && (CHECKS.test(playability(id)) || warningShown()))) location.href = url;
          }, 2500);
          return;
        } catch (e) {}
      }
    }
    location.href = url;
  }

  function play() { if (!call("playVideo").ok) { const v = video(); if (v) v.play().catch(() => {}); } }
  function pause() {
    if (!call("pauseVideo").ok) { const v = video(); if (v) v.pause(); }
    // YouTube NonStop (in YukiTube) holds back any pause that does not follow
    // a click or key press in the page, taking it for YouTube's "Continue
    // watching?" pause. A pause from the remote is the user's own, so finish
    // it with the original pause NonStop keeps as yns_pause.
    const pv = pageWin.document.querySelector("#movie_player video") || pageWin.document.querySelector("video");
    try { if (pv && !pv.paused && typeof pv.yns_pause === "function") pv.yns_pause(); } catch (e) {}
  }
  function seekTo(t) {
    const v = video();
    const d = v && isFinite(v.duration) ? v.duration : 1e9;
    t = Math.max(0, Math.min(t, d - 0.5));
    if (call("seekTo", t, true).ok || !v) return;
    // no player API (userscript sandbox): set the media element directly and
    // re-apply if YouTube's player snaps back (e.g. right after play()).
    v.currentTime = t;
    let tries = 0;
    const check = () => {
      const cur = video();
      if (!cur || tries++ > 4) return;
      if (Math.abs(cur.currentTime - t) > 3) cur.currentTime = t;
      if (tries < 5) setTimeout(check, 350);
    };
    setTimeout(check, 350);
  }
  function setVolume(n) {
    n = Math.max(0, Math.min(100, Math.round(n)));
    if (call("setVolume", n).ok) {
      if (n > 0) call("unMute");
    } else {
      const v = video();
      if (v) { v.volume = n / 100; if (n > 0) v.muted = false; }
    }
  }

  async function search(q, reqId) {
    let items = [], error = "";
    try {
      if (isMusic) throw new Error("search only from www.youtube.com");
      items = await pageVideos("/results?search_query=" + encodeURIComponent(q) + "&sp=EgIQAQ%253D%253D", 25);
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "search_results", reqId, items, error });
  }

  // Videos from a YouTube page's ytInitialData: search results, the home
  // feed, related videos. Both layouts (videoRenderer, lockupViewModel);
  // ads and Shorts are left out.
  const SKIP = new Set(["adSlotRenderer", "promotedSparklesWebRenderer", "reelShelfRenderer", "richShelfRenderer",
    "shortsLockupViewModel", "reelItemRenderer"]);
  function videosIn(data, limit) {
    const items = [], seen = new Set();
    const txt = (n) => !n ? "" : n.simpleText || (n.runs || []).map((x) => x.text).join("");
    const first = (n, key) => {
      if (!n || typeof n !== "object") return null;
      if (!Array.isArray(n) && key in n) return n[key];
      for (const k in n) { const r = first(n[k], key); if (r) return r; }
      return null;
    };
    const add = (it) => { if (it.id && !seen.has(it.id)) { seen.add(it.id); items.push(it); } };
    const walk = (n) => {
      if (items.length >= limit || !n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      const vr = n.videoRenderer || n.compactVideoRenderer || n.playlistVideoRenderer;
      if (vr && vr.videoId) {
        add({
          id: vr.videoId,
          title: txt(vr.title),
          channel: txt(vr.ownerText || vr.longBylineText || vr.shortBylineText),
          duration: txt(vr.lengthText) || (vr.badges ? "LIVE" : ""),
          views: txt(vr.shortViewCountText || vr.viewCountText),
        });
        return;
      }
      const lv = n.lockupViewModel;
      if (lv) {
        if (lv.contentType === "LOCKUP_CONTENT_TYPE_VIDEO" && lv.contentId) {
          const md = (lv.metadata && lv.metadata.lockupMetadataViewModel) || {};
          const rows = (md.metadata && md.metadata.contentMetadataViewModel &&
            md.metadata.contentMetadataViewModel.metadataRows) || [];
          const part = (r) => (rows[r] && rows[r].metadataParts && rows[r].metadataParts[0] &&
            rows[r].metadataParts[0].text && rows[r].metadataParts[0].text.content) || "";
          const badge = first(lv.contentImage, "thumbnailBadgeViewModel") || {};
          add({ id: lv.contentId, title: (md.title && md.title.content) || "", channel: part(0),
            duration: badge.text || "", views: part(1) });
        }
        return;
      }
      for (const k in n) if (!SKIP.has(k)) walk(n[k]);
    };
    walk(data);
    return items;
  }

  async function pageVideos(path, limit) {
    const r = await fetch(path, { credentials: "include" });
    const html = await r.text();
    const m = html.match(/(?:var ytInitialData|window\["ytInitialData"\])\s*=\s*(\{.+?\});\s*<\/script>/s);
    if (!m) throw new Error("no data");
    return videosIn(JSON.parse(m[1]), limit);
  }

  // YouTube's "Music" tab on the home page, for the signed-in account: music
  // only, picked from what the account listens to. The tab's name is in the
  // account's language.
  const MUSIC = /^(music|muzic[aă]|музыка|музика|musik|musique|m[uú]sica|muziek|muzyka|hudba|zene|musiikki|μουσική|müzik)$/i;
  const cfg = (k) => { try { return pageWin.ytcfg.get(k); } catch (e) { return undefined; } };
  const plain = (o) => o === undefined ? undefined : JSON.parse((pageWin.JSON || JSON).stringify(o));

  function musicChipToken(data) { return chipToken(data, MUSIC); }
  // The home page's chip (Music, Live…) whose name matches re: its token.
  function chipToken(data, re) {
    let token = "";
    const txt = (n) => !n ? "" : typeof n === "string" ? n : n.simpleText || n.content ||
      (n.runs || []).map((x) => x.text).join("");
    const tokenIn = (n) => {
      if (!n || typeof n !== "object" || token) return "";
      if (n.continuationCommand && n.continuationCommand.token) return n.continuationCommand.token;
      for (const k in n) { const t = tokenIn(n[k]); if (t) return t; }
      return "";
    };
    const walk = (n) => {
      if (token || !n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      for (const k in n) {
        const v = n[k];
        if (/chip/i.test(k) && v && typeof v === "object" && !Array.isArray(v) && re.test(txt(v.text).trim())) {
          token = tokenIn(v);
          if (token) return;
        }
        walk(v);
      }
    };
    walk(data);
    return token;
  }

  // The Authorization header YouTube's own requests carry when signed in.
  async function authHeader() {
    const m = document.cookie.match(/(?:^|;\s*)(?:SAPISID|__Secure-3PAPISID)=([^;]+)/);
    if (!m) return "";
    const ts = Math.floor(Date.now() / 1000);
    const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(ts + " " + m[1] + " " + location.origin));
    const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    return "SAPISIDHASH " + ts + "_" + hex;
  }

  async function pageData(path) {
    const r = await fetch(path, { credentials: "include" });
    const html = await r.text();
    const m = html.match(/(?:var ytInitialData|window\["ytInitialData"\])\s*=\s*(\{.+?\});\s*<\/script>/s);
    if (!m) throw new Error("no data");
    return JSON.parse(m[1]);
  }

  // A continuation of a page (the next rows of a feed or a playlist), as
  // YouTube's own scripts ask for it.
  async function browseMore(token) {
    return browse({ continuation: token });
  }

  async function browse(req) {
    return api("browse", req);
  }

  // A call to YouTube's own API (youtubei/v1/<path>), as the page makes it.
  async function api(path, req) {
    const headers = {
      "Content-Type": "application/json",
      "X-Youtube-Client-Name": String(cfg("INNERTUBE_CONTEXT_CLIENT_NAME") || 1),
      "X-Youtube-Client-Version": String(cfg("INNERTUBE_CLIENT_VERSION") || ""),
      "X-Goog-AuthUser": String(cfg("SESSION_INDEX") || 0),
      "X-Origin": location.origin,
    };
    const auth = await authHeader();
    if (auth) headers.Authorization = auth;
    const key = cfg("INNERTUBE_API_KEY");
    const res = await fetch("/youtubei/v1/" + path + "?prettyPrint=false" + (key ? "&key=" + encodeURIComponent(key) : ""), {
      method: "POST", credentials: "include", headers,
      body: JSON.stringify(Object.assign({ context: plain(cfg("INNERTUBE_CONTEXT")) || {} }, req)),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }

  async function musicTabData() {
    const token = musicChipToken(await pageData("/"));
    if (!token) throw new Error("no Music tab");
    return browseMore(token);
  }

  async function musicTab(limit) {
    return videosIn(await musicTabData(), limit);
  }

  // The songs of a YouTube Mix (a watch page opened with list=RD<id>):
  // music like that one, personalised for the signed-in account.
  async function mixOf(id, limit) {
    const r = await fetch("/watch?v=" + encodeURIComponent(id) + "&list=RD" + encodeURIComponent(id),
      { credentials: "include" });
    const html = await r.text();
    const m = html.match(/(?:var ytInitialData|window\["ytInitialData"\])\s*=\s*(\{.+?\});\s*<\/script>/s);
    if (!m) return [];
    const out = [];
    const txt = (n) => !n ? "" : n.simpleText || (n.runs || []).map((x) => x.text).join("");
    const walk = (n) => {
      if (out.length >= limit || !n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      const pv = n.playlistPanelVideoRenderer;
      if (pv && pv.videoId) {
        out.push({ id: pv.videoId, title: txt(pv.title), channel: txt(pv.shortBylineText || pv.longBylineText),
          duration: txt(pv.lengthText), views: "" });
        return;
      }
      for (const k in n) walk(n[k]);
    };
    walk(JSON.parse(m[1]));
    return out;
  }

  // Music for the signed-in account, fresh: the Mixes of what it listened to
  // lately (YouTube's watch history, newest first; the player's own
  // most-played as well), then YouTube's Music tab. What was just heard is
  // left out.
  async function recommend(reqId, val) {
    let items = [], error = "", recent = [];
    try {
      if (isMusic) throw new Error("recommendations only from www.youtube.com");
      try { recent = await pageVideos("/feed/history", 20); } catch (e) { recent = []; }
      const local = (val && Array.isArray(val.seeds)) ? val.seeds.map(String) : [];
      const seeds = [];
      for (const id of recent.map((v) => v.id).concat(local)) {
        if (seeds.length >= 4) break;
        if (!seeds.includes(id)) seeds.push(id);
      }
      const mixes = await Promise.all(seeds.map((id) => mixOf(id, 25).catch(() => [])));
      let tab = [];
      try { tab = await musicTab(30); } catch (e) { if (!seeds.length) throw e; }
      const heard = new Set(recent.map((v) => v.id).concat(seeds));
      const seen = new Set();
      const take = (v) => { if (v && v.id && !heard.has(v.id) && !seen.has(v.id)) { seen.add(v.id); items.push(v); } };
      for (let i = 0; i < 25; i++) mixes.forEach((mx) => take(mx[i]));
      tab.forEach(take);
      items = items.slice(0, 40);
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "recommendations", reqId, items, error, loggedIn: account().loggedIn, fresh: recent.length > 0 });
  }

  // Shorts in a page's data (the home feed's Shorts shelves, a search for
  // Shorts): the newer lockups and the older reel items.
  function shortsIn(data, limit) {
    const items = [], seen = new Set();
    const txt = (n) => !n ? "" : typeof n === "string" ? n : n.content || n.simpleText ||
      (n.runs || []).map((x) => x.text).join("");
    const walk = (n) => {
      if (items.length >= limit || !n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      const sl = n.shortsLockupViewModel;
      if (sl) {
        const ep = sl.onTap && sl.onTap.innertubeCommand && sl.onTap.innertubeCommand.reelWatchEndpoint;
        const id = (ep && ep.videoId) || String(sl.entityId || "").replace(/^shorts-shelf-item-/, "");
        const md = sl.overlayMetadata || {};
        if (id && !seen.has(id)) {
          seen.add(id);
          items.push({ id, title: txt(md.primaryText) || txt(sl.accessibilityText), channel: "",
            duration: "SHORTS", views: txt(md.secondaryText), short: true });
        }
        return;
      }
      const ri = n.reelItemRenderer;
      if (ri && ri.videoId) {
        if (!seen.has(ri.videoId)) {
          seen.add(ri.videoId);
          items.push({ id: ri.videoId, title: txt(ri.headline), channel: "", duration: "SHORTS",
            views: txt(ri.viewCountText), short: true });
        }
        return;
      }
      for (const k in n) if (k !== "adSlotRenderer") walk(n[k]);
    };
    walk(data);
    return items;
  }

  // YouTube's search with a filter (sp: Shorts, Live), as its page asks for
  // it: the results and the token for the next ones.
  const SP_SHORTS = "EgIQCQ==", SP_LIVE = "EgJAAQ==";
  async function searchFor(q, sp, kind) {
    const data = await api("search", { query: q, params: sp });
    return { items: kind === "shorts" ? shortsIn(data, 60) : videosIn(data, 60), next: moreToken(data) };
  }
  // What to search for: the channels and titles played lately here.
  function searchTerms(val, fallback) {
    const t = (val && Array.isArray(val.terms) ? val.terms.map(String).filter(Boolean) : []);
    return t.length ? t[Math.floor(Math.random() * t.length)] : fallback;
  }

  // The feed's Shorts or Live: from the home page (the account's own), then
  // a search with that filter for what is played here. Tokens for more:
  // "h:" the home page's next rows, "s:" the search's next results.
  async function feedKind(kind, val) {
    let items = [], next = "";
    if (kind === "live") {
      try {
        const token = chipToken(await pageData("/"), LIVE_CHIP);
        if (token) {
          const data = await browseMore(token);
          items = videosIn(data, 60);
          const t = moreToken(data);
          next = t ? "h:" + t : "";
        }
      } catch (e) { items = []; }
    } else {
      try {
        let data = await browse({ browseId: "FEwhat_to_watch" });
        items = shortsIn(data, 60);
        // the Shorts shelves are a few rows apart: two more pages of the feed
        for (let i = 0; i < 2 && items.length < 12; i++) {
          const t = moreToken(data);
          if (!t) break;
          data = await browseMore(t);
          const have = new Set(items.map((x) => x.id));
          items = items.concat(shortsIn(data, 60).filter((x) => !have.has(x.id)));
        }
      } catch (e) { items = []; }
    }
    const generic = kind === "live" ? "live" : "shorts";
    for (const q of [searchTerms(val, generic), generic]) {
      if (items.length >= 12) break;
      const r = await searchFor(q, kind === "live" ? SP_LIVE : SP_SHORTS, kind);
      const have = new Set(items.map((x) => x.id));
      items = items.concat(r.items.filter((x) => !have.has(x.id)));
      if (r.next) next = "s:" + r.next;
    }
    return { items, next };
  }
  const LIVE_CHIP = /^(live|[iî]n direct|live acum|в эфире|прямые трансляции|en direct|en vivo|ao vivo|na żywo|canlı|im livestream)$/i;

  async function kindMore(kind, token, val) {
    if (token.startsWith("s:")) {
      const data = await api("search", { continuation: token.slice(2) });
      const t = moreToken(data);
      return { items: kind === "shorts" ? shortsIn(data, 60) : videosIn(data, 60), next: t ? "s:" + t : "" };
    }
    if (token.startsWith("h:")) {
      const data = await browseMore(token.slice(2));
      const t = moreToken(data);
      return { items: kind === "shorts" ? shortsIn(data, 60) : videosIn(data, 60), next: t ? "h:" + t : "" };
    }
    // nothing more from where it came: another search
    const r = await searchFor(searchTerms(val, kind === "live" ? "live" : "shorts"),
      kind === "live" ? SP_LIVE : SP_SHORTS, kind);
    return { items: r.items, next: r.next ? "s:" + r.next : "" };
  }

  // All of YouTube, not only music: the home page's feed (for the account
  // signed in, or for what this browser watched), then, when that is thin
  // (signed out, no history), what YouTube suggests next to what was played
  // here lately.
  async function feed(reqId, val) {
    let items = [], error = "", next = "";
    const kind = val && (val.kind === "shorts" || val.kind === "live") ? val.kind : "";
    try {
      if (isMusic) throw new Error("feed only from www.youtube.com");
      if (kind) {
        const r = await feedKind(kind, val);
        items = r.items.slice(0, 60);
        next = r.next;
        if (!items.length) throw new Error("empty feed");
        send({ type: "recommendations", reqId, items, error, next, kind: "feed", feedKind: kind,
          loggedIn: account().loggedIn });
        return;
      }
      // asked the way YouTube's own page asks for it, so that its next
      // rows (the continuation) are given too
      try {
        const data = await browse({ browseId: "FEwhat_to_watch" });
        items = videosIn(data, 60);
        next = moreToken(data);
      } catch (e) { items = []; }
      if (!items.length) {
        try { items = await pageVideos("/", 60); } catch (e) { items = []; }
        next = "";
      }
      if (items.length < 10) {
        const seeds = [];
        const cur = videoId();
        if (cur) seeds.push(cur);
        for (const id of (val && Array.isArray(val.seeds) ? val.seeds.map(String) : [])) {
          if (seeds.length >= 3) break;
          if (!seeds.includes(id)) seeds.push(id);
        }
        items = items.concat(await relatedTo(seeds, new Set(items.map((v) => v.id))));
        next = "";
      }
      items = items.slice(0, 60);
      if (!items.length) throw new Error("empty feed");
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "recommendations", reqId, items, error, next, kind: "feed", feedKind: kind,
      loggedIn: account().loggedIn });
  }

  // The feed's next rows, as YouTube loads them when its page is scrolled
  // down: the home feed's continuation, or (without one: signed out, no
  // history) what YouTube suggests next to the last videos shown.
  async function feedMore(reqId, val) {
    let items = [], error = "", next = "";
    const kind = val && (val.kind === "shorts" || val.kind === "live") ? val.kind : "";
    try {
      if (isMusic) throw new Error("feed only from www.youtube.com");
      if (kind) {
        const seen = new Set(val && Array.isArray(val.seen) ? val.seen.map(String) : []);
        const r = await kindMore(kind, String(val.token || ""), val);
        items = r.items.filter((x) => !seen.has(x.id));
        next = r.next;
        if (!items.length && !next) throw new Error("no more");
        send({ type: "recommendations", reqId, items, error, next, kind: "feedMore" });
        return;
      }
      const token = val && val.token ? String(val.token) : "";
      if (token) {
        const data = await browseMore(token);
        items = videosIn(data, 60);
        next = moreToken(data);
      }
      if (!items.length) {
        const seeds = (val && Array.isArray(val.seeds) ? val.seeds.map(String) : []).slice(0, 3);
        items = await relatedTo(seeds, new Set(val && Array.isArray(val.seen) ? val.seen.map(String) : []));
        next = "";
      }
      if (!items.length) throw new Error("no more");
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "recommendations", reqId, items, error, next, kind: "feedMore" });
  }

  // Videos suggested next to these, taken in turns, without those in seen.
  async function relatedTo(seeds, seen) {
    const rel = await Promise.all(seeds.map((id) => pageVideos("/watch?v=" + encodeURIComponent(id), 25).catch(() => [])));
    const items = [];
    seeds.forEach((id) => seen.add(id));
    for (let i = 0; i < 25; i++) rel.forEach((r) => { const v = r[i]; if (v && v.id && !seen.has(v.id)) { seen.add(v.id); items.push(v); } });
    return items;
  }

  // The token for a feed's next rows: its last continuationItemRenderer
  // (the chips at the top have tokens too, those are other feeds).
  function moreToken(data) {
    const tokenIn = (n) => {
      if (!n || typeof n !== "object") return "";
      if (n.continuationCommand && n.continuationCommand.token) return n.continuationCommand.token;
      for (const k in n) { const t = tokenIn(n[k]); if (t) return t; }
      return "";
    };
    let token = "";
    const walk = (n) => {
      if (!n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      const c = n.continuationItemRenderer;
      if (c) {
        // directly, or wrapped (commandExecutorCommand) as YouTube does now
        const t = tokenIn(c);
        if (t) token = t;
        return;
      }
      for (const k in n) walk(n[k]);
    };
    walk(data);
    return token;
  }

  // ------------------------------------------------------------ playlists
  // Playlists in a page's data: the newer lockups (playlists, albums, mixes)
  // and the older renderers. Each one: the list's id, its first video (for
  // the thumbnail and to start playing), title, owner, size.
  function listsIn(data, limit) {
    const items = [], seen = new Set();
    const txt = (n) => !n ? "" : typeof n === "string" ? n : n.simpleText || n.content ||
      (n.runs || []).map((x) => x.text).join("");
    const first = (n, key) => {
      if (!n || typeof n !== "object") return null;
      if (!Array.isArray(n) && key in n) return n[key];
      for (const k in n) { const r = first(n[k], key); if (r) return r; }
      return null;
    };
    const thumbId = (n) => {
      const m = JSON.stringify(n || {}).match(/\/vi\/([\w-]{11})\//);
      return m ? m[1] : "";
    };
    const add = (it) => {
      if (it.list && !seen.has(it.list) && items.length < limit) { seen.add(it.list); items.push(it); }
    };
    const walk = (n) => {
      if (items.length >= limit || !n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      const lv = n.lockupViewModel;
      if (lv) {
        if (lv.contentType && lv.contentType !== "LOCKUP_CONTENT_TYPE_VIDEO" && lv.contentId &&
            !/^UC/.test(lv.contentId)) {
          const md = (lv.metadata && lv.metadata.lockupMetadataViewModel) || {};
          const rows = (md.metadata && md.metadata.contentMetadataViewModel &&
            md.metadata.contentMetadataViewModel.metadataRows) || [];
          const parts = (rows[0] && rows[0].metadataParts || []).map((p) => txt(p.text)).filter(Boolean);
          const we = first(lv.rendererContext, "watchEndpoint") || {};
          const badge = first(lv.contentImage, "thumbnailBadgeViewModel") || {};
          add({ list: lv.contentId, id: we.videoId || thumbId(lv.contentImage), title: txt(md.title),
            channel: parts.filter((p) => !/^(playlist|mix|album|podcast)$/i.test(p)).join(" · "),
            duration: badge.text || "", views: "" });
        }
        return;
      }
      const pr = n.playlistRenderer || n.gridPlaylistRenderer || n.radioRenderer || n.compactRadioRenderer ||
        n.compactPlaylistRenderer;
      if (pr && pr.playlistId) {
        const we = first(pr.navigationEndpoint, "watchEndpoint") || {};
        add({ list: pr.playlistId, id: we.videoId || thumbId(pr.thumbnail || pr.thumbnails), title: txt(pr.title),
          channel: txt(pr.shortBylineText || pr.longBylineText),
          duration: txt(pr.videoCountShortText || pr.videoCountText || pr.thumbnailText), views: "" });
        return;
      }
      for (const k in n) if (!SKIP.has(k) || k === "richShelfRenderer") walk(n[k]);
    };
    walk(data);
    return items;
  }

  function tokenIn(n) {
    if (!n || typeof n !== "object") return "";
    if (Array.isArray(n)) {
      for (const v of n) { const t = tokenIn(v); if (t) return t; }
      return "";
    }
    const c = n.continuationItemRenderer || n.continuationItemViewModel;
    if (c) {
      const m = JSON.stringify(c).match(/"continuationCommand":\{"token":"([^"]+)"/);
      return m ? m[1] : "";
    }
    for (const k in n) { const t = tokenIn(n[k]); if (t) return t; }
    return "";
  }

  // The account's own playlists (and the ones it saved), with Liked videos
  // and Watch later.
  async function myLists() {
    let data = await pageData("/feed/playlists");
    let items = listsIn(data, 200);
    for (let i = 0; i < 5 && items.length < 200; i++) {
      const tok = tokenIn(data);
      if (!tok) break;
      try { data = await browseMore(tok); } catch (e) { break; }
      const more = listsIn(data, 200);
      if (!more.length) break;
      items = items.concat(more.filter((x) => !items.some((y) => y.list === x.list)));
    }
    if (!items.length) items = listsIn(await pageData("/feed/library"), 200);
    for (const special of ["WL", "LL"]) {
      if (items.some((x) => x.list === special)) continue;
      let songs = [];
      try { songs = await playlistVideos(special, 1); } catch (e) {}
      if (songs.length) items.unshift({ list: special, id: songs[0].id, title: "", channel: "", duration: "", views: "" });
    }
    return items;
  }

  // Playlists YouTube picks: the mixes and playlists of the home page and of
  // its Music tab, "My Mix", the Mix of what was heard lately, and playlists
  // like the ones of the channels heard most.
  async function suggestedLists(val) {
    const signed = account().loggedIn;
    const seeds = ((val && val.seeds) || []).filter((x) => x && x.id);
    let recent = [];
    if (signed) { try { recent = await pageVideos("/feed/history", 10); } catch (e) {} }
    const pool = [];
    for (const v of recent.concat(seeds)) if (!pool.some((x) => x.id === v.id)) pool.push(v);
    const mixes = pool.slice(0, 6).map((v) => ({ list: "RD" + v.id, id: v.id,
      title: "Mix – " + (v.title || ""), channel: v.channel || "YouTube", duration: "Mix", views: "" }));
    const channels = [];
    for (const v of pool) {
      const c = (v.channel || "").replace(/\s*-\s*Topic$/i, "").replace(/VEVO$/i, "").trim();
      if (c && !channels.includes(c)) channels.push(c);
      if (channels.length >= 3) break;
    }
    const jobs = [
      pageData("/").then((d) => listsIn(d, 30)).catch(() => []),
      signed ? musicTabData().then((d) => listsIn(d, 30)).catch(() => []) : Promise.resolve([]),
      ...channels.map((c) => pageData("/results?search_query=" + encodeURIComponent(c) + "&sp=EgIQAw%253D%253D")
        .then((d) => listsIn(d, 8)).catch(() => [])),
    ];
    const lists = await Promise.all(jobs);
    const out = [], seen = new Set();
    const take = (x) => { if (x && x.list && x.id && !seen.has(x.list)) { seen.add(x.list); out.push(x); } };
    for (let i = 0; i < 30; i++) {
      take(mixes[i]);
      lists.forEach((l) => take(l[i]));
    }
    return out.slice(0, 60);
  }

  // The videos of a playlist. A Mix has no playlist page: its videos are
  // the ones beside the player on its watch page.
  async function playlistVideos(list, limit, firstId) {
    if (/^RD/.test(list)) {
      const id = firstId || list.slice(2);
      const out = [];
      const txt = (n) => !n ? "" : n.simpleText || (n.runs || []).map((x) => x.text).join("");
      const walk = (n) => {
        if (out.length >= limit || !n || typeof n !== "object") return;
        if (Array.isArray(n)) { n.forEach(walk); return; }
        const pv = n.playlistPanelVideoRenderer;
        if (pv && pv.videoId) {
          out.push({ id: pv.videoId, title: txt(pv.title), channel: txt(pv.shortBylineText || pv.longBylineText),
            duration: txt(pv.lengthText), views: "" });
          return;
        }
        for (const k in n) walk(n[k]);
      };
      walk(await pageData("/watch?v=" + encodeURIComponent(id) + "&list=" + encodeURIComponent(list)));
      return out;
    }
    let data = await pageData("/playlist?list=" + encodeURIComponent(list));
    let items = videosIn(data, limit);
    for (let i = 0; i < 10 && items.length < limit; i++) {
      const tok = tokenIn(data);
      if (!tok) break;
      try { data = await browseMore(tok); } catch (e) { break; }
      const more = videosIn(data, limit).filter((x) => !items.some((y) => y.id === x.id));
      if (!more.length) break;
      items = items.concat(more);
    }
    return items.slice(0, limit);
  }

  async function playlists(reqId, val) {
    const kind = (val && val.kind) === "mine" ? "mine" : "suggested";
    let items = [], error = "";
    try {
      if (isMusic) throw new Error("playlists only from www.youtube.com");
      if (kind === "mine" && !account().loggedIn) throw new Error("signed out");
      items = kind === "mine" ? await myLists() : await suggestedLists(val);
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "playlists", reqId, kind, items, error, loggedIn: account().loggedIn });
  }

  async function playlistItems(reqId, val) {
    let items = [], error = "";
    try {
      items = await playlistVideos(String(val.list), 200, val.id);
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "playlist_items", reqId, list: val.list, items, error });
  }

  // Plays a playlist: from the given video, or from its first one.
  async function openList(val) {
    const list = String(val.list);
    let id = val.id ? String(val.id) : "";
    if (!id) {
      try { const v = await playlistVideos(list, 1); id = v.length ? v[0].id : ""; } catch (e) {}
    }
    if (!id && /^RD/.test(list)) id = list.slice(2);
    if (id) navigate(id, 0, list, Number(val.index) || 0);
  }

  // ------------------------------------------------- save to a playlist
  // The account's playlists, each with whether the video is in it (what
  // YouTube's own "Save" menu shows).
  function saveOptions(data) {
    const out = [], seen = new Set();
    const text = (t) => !t ? "" : (typeof t === "string" ? t : (t.simpleText || t.content ||
      (Array.isArray(t.runs) ? t.runs.map((r) => r.text).join("") : "")));
    (function walk(n) {
      if (!n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      const o = n.playlistAddToOptionRenderer;
      if (o && o.playlistId && !seen.has(o.playlistId)) {
        seen.add(o.playlistId);
        out.push({ list: o.playlistId, title: text(o.title), has: o.containsSelectedVideos === "ALL",
                   privacy: String(o.privacy || "") });
        return;
      }
      // the newer layout: list items with a toggle that adds / removes
      const li = n.listItemViewModel;
      if (li) {
        const s = JSON.stringify(li);
        const m = s.match(/"playlistId":"([^"]+)"/);
        if (m && !seen.has(m[1])) {
          seen.add(m[1]);
          const has = /"(?:isSelected|selected|isToggled|toggled)":true/.test(s);
          out.push({ list: m[1], title: text(li.title), has, privacy: "" });
        }
        return;
      }
      for (const k in n) walk(n[k]);
    })(data);
    return out;
  }

  async function saveLists(reqId, val) {
    let items = [], error = "";
    const id = String(val && val.id || videoId() || "");
    try {
      if (isMusic) throw new Error("only from www.youtube.com");
      if (!account().loggedIn) throw new Error("signed out");
      if (!id) throw new Error("no video");
      items = saveOptions(await api("playlist/get_add_to_playlist", { videoIds: [id], excludeWatchLater: false }));
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "save_lists", reqId, id, items, error, loggedIn: account().loggedIn });
  }

  // Adds the video to a playlist or takes it out; or makes a new private
  // playlist with it (val.title, no val.list).
  async function saveTo(reqId, val) {
    let error = "", list = String(val && val.list || "");
    const id = String(val && val.id || videoId() || "");
    const add = !(val && val.add === false);
    try {
      if (!id) throw new Error("no video");
      let r;
      if (!list) {
        r = await api("playlist/create", { title: String(val && val.title || "YukiTube").slice(0, 150),
                                           privacyStatus: "PRIVATE", videoIds: [id] });
        list = r.playlistId || "";
        if (!list) throw new Error("not created");
      } else {
        r = await api("browse/edit_playlist", { playlistId: list, actions: [add
          ? { action: "ACTION_ADD_VIDEO", addedVideoId: id }
          : { action: "ACTION_REMOVE_VIDEO_BY_VIDEO_ID", removedVideoId: id }] });
        if (r.status && r.status !== "STATUS_SUCCEEDED") throw new Error(String(r.status));
      }
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "saved", reqId, id, list, add, title: val && val.title || "", error });
  }

  // ------------------------------------------------------------- history
  // The account's watch history (youtube.com/feed/history), newest first.
  async function watchHistory(reqId) {
    let items = [], error = "";
    try {
      if (isMusic) throw new Error("only from www.youtube.com");
      if (!account().loggedIn) throw new Error("signed out");
      items = videosIn(await browse({ browseId: "FEhistory" }), 40);
    } catch (e) { error = String(e && e.message || e); }
    send({ type: "history", reqId, items, error, loggedIn: account().loggedIn });
  }

  // -------------------------------------------------------------- quality
  // The video quality the remote picked ("hd720", "large"…, or "auto"). It
  // holds for every video the page plays next; when a video does not have
  // it, the nearest lower one it has.
  const QORDER = ["highres", "hd2880", "hd2160", "hd1440", "hd1080", "hd720", "large", "medium", "small", "tiny"];
  let wantQ = "", qKey = "", qTries = 0, qAt = 0;
  function qualities() {
    const r = call("getAvailableQualityLevels");
    return (r.ok && Array.isArray(r.v) ? Array.from(r.v) : []).filter((q) => QORDER.includes(q));
  }
  // The video has a 60 fps version (YouTube's "720p60" and up).
  function fps60() {
    const r = call("getAvailableQualityData");
    return r.ok && Array.isArray(r.v) && r.v.some((d) => d && /p(48|50|60)/.test(String(d.qualityLabel || "")));
  }
  function quality() {
    const r = call("getPlaybackQuality");
    return r.ok && typeof r.v === "string" ? r.v : "";
  }
  // later: from the next video on (the one playing keeps its stream: a
  // change now reloads it, a gap in the sound).
  let qHold = "";
  function setQuality(q, later) {
    q = String(q || "");
    if (q !== "auto" && !QORDER.includes(q)) return;
    if (q !== wantQ) { wantQ = q; qKey = ""; qAt = 0; }
    qHold = later ? videoId() : "";
    applyQuality();
  }
  function applyQuality() {
    if (!wantQ || isMusic || $("#movie_player.ad-showing")) return;
    if (qHold && qHold === videoId()) return;
    const levels = qualities();
    if (!levels.length) return;
    let target = wantQ;
    if (target !== "auto" && !levels.includes(target)) {
      const i = QORDER.indexOf(target);
      target = levels.find((q) => QORDER.indexOf(q) >= i) || levels[levels.length - 1];
    }
    const key = videoId() + "|" + target;
    if (key !== qKey) { qKey = key; qTries = 0; }
    const now = Date.now();
    // A few tries a couple of seconds apart: YouTube may reset it while the
    // video starts; after that it is left alone.
    if (qTries >= 4 || now - qAt < 2000) return;
    if (target === "auto") {
      qTries = 4;
      call("setPlaybackQualityRange", "auto", "auto");
      return;
    }
    if (quality() === target) { qTries = 4; return; }
    qTries++;
    qAt = now;
    call("setPlaybackQualityRange", target, target);
    call("setPlaybackQuality", target);
    setTimeout(() => push(true), 1500);
  }

  // ---------------------------------------------------------------- video
  // The remote's video mode: frames of the playing video, drawn into a
  // canvas and sent as JPEG, while the remote keeps asking (every few
  // seconds; it stops on its own when the remote stops asking).
  // Each new picture of the video is sent (its own frame rate, up to
  // maxFps): the page checks for one every few milliseconds, and a frame
  // still on its way makes the next ones wait (a slow link drops frames,
  // it does not fall behind).
  let videoUntil = 0, videoW = 854, videoTimer = 0, frameBusy = false, lastFrameT = -1, lastFrameAt = 0;
  let maxFps = 60, lastShown = -1, lastSentAt = 0;
  let canvas = null;
  function shownFrames(v) {
    try {
      const q = v.getVideoPlaybackQuality && v.getVideoPlaybackQuality();
      if (q) return q.totalVideoFrames - q.droppedVideoFrames;
    } catch (e) {}
    return -1;
  }
  function frameTick() {
    if (!sendFrame || Date.now() > videoUntil) { clearInterval(videoTimer); videoTimer = 0; return; }
    if (frameBusy) return;
    const v = video();
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    const now = Date.now();
    if (now - lastSentAt < 1000 / maxFps - 2) return;
    // Only a new picture; a still one (paused) is sent again once a second.
    const shown = shownFrames(v);
    const fresh = shown >= 0 ? shown !== lastShown : v.currentTime !== lastFrameT;
    if (!fresh && now - lastFrameAt < 1000) return;
    const w = Math.min(videoW, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth);
    if (!canvas) canvas = document.createElement("canvas");
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    try {
      canvas.getContext("2d", { alpha: false }).drawImage(v, 0, 0, w, h);
    } catch (e) { return; }
    lastShown = shown;
    lastFrameT = v.currentTime;
    lastFrameAt = now;
    lastSentAt = now;
    frameBusy = true;
    const done = (more) => {
      frameBusy = false;
      if (more === false) videoUntil = 0;
    };
    // toBlob encodes off the page's thread; the raw JPEG goes as it is
    // (binary) where the bridge can, else as base64 text.
    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (!blob) { done(true); return; }
        sendFrame(blob, done);
      }, "image/jpeg", 0.72);
    } else {
      let data = "";
      try { data = canvas.toDataURL("image/jpeg", 0.72); } catch (e) { done(true); return; }
      sendFrame(data.slice(data.indexOf(",") + 1), done);
    }
  }

  function videoMode(val) {
    if (val && val.q) setQuality(val.q, !!val.later);
    if (!sendFrame) return;
    if (!val || !val.on) { videoUntil = 0; return; }
    videoW = Math.max(160, Math.min(1920, Number(val.w) || 854));
    // older remotes ask for 25 a second: the video's own rate for the newer
    // ones (they ask up to 60)
    maxFps = Math.max(5, Math.min(60, Number(val.fps) || 25));
    videoUntil = Date.now() + 6000;
    lastFrameT = -1;
    lastShown = -1;
    if (!videoTimer) videoTimer = setInterval(frameTick, 4);
  }

  function handle(msg) {
    if (!msg || msg.type !== "cmd") return;
    const v = video();
    const val = msg.value;
    switch (msg.action) {
      case "toggle": (v && !v.paused && !v.ended) ? pause() : play(); break;
      case "play": play(); break;
      case "pause": pause(); break;
      case "stop": pause(); seekTo(0); break;
      case "next": {
        const b = isMusic ? $(".next-button") : $(".ytp-next-button");
        if (b && (isMusic || visible(b))) b.click(); else call("nextVideo");
        break;
      }
      case "prev": {
        if (v && v.currentTime > 4) { seekTo(0); break; }
        const b = isMusic ? $(".previous-button") : $(".ytp-prev-button");
        if (b && (isMusic || visible(b))) b.click(); else history.back();
        break;
      }
      case "seek": seekTo(Number(val) || 0); break;
      case "seekRel": if (v) seekTo(v.currentTime + (Number(val) || 0)); break;
      case "volume": setVolume(Number(val)); break;
      case "mute": {
        const m = call("isMuted");
        const muted = m.ok ? m.v : v && v.muted;
        if (val === undefined ? muted : !val) { if (!call("unMute").ok && v) v.muted = false; }
        else { if (!call("mute").ok && v) v.muted = true; }
        break;
      }
      case "rate": if (!call("setPlaybackRate", Number(val)).ok && v) v.playbackRate = Number(val); break;
      case "loop": if (v) v.loop = val === undefined ? !v.loop : !!val; break;
      case "like": { const b = likeButton(); if (b) b.click(); break; }
      case "skipAd": {
        const b = $(".ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern");
        if (b) b.click();
        break;
      }
      case "open": if (val && val.id) navigate(String(val.id), val.t); break;
      case "search": search(String(val || ""), msg.reqId); return;
      case "recommend": recommend(msg.reqId, val); return;
      case "feed": feed(msg.reqId, val); return;
      case "feedMore": feedMore(msg.reqId, val); return;
      case "playlists": playlists(msg.reqId, val); return;
      case "playlistItems": if (val && val.list) playlistItems(msg.reqId, val); return;
      case "openList": if (val && val.list) openList(val); break;
      case "saveLists": saveLists(msg.reqId, val); return;
      case "saveTo": saveTo(msg.reqId, val); return;
      case "history": watchHistory(msg.reqId); return;
      case "video": videoMode(val); return;
      case "quality": setQuality(val && typeof val === "object" ? val.q : val, !!(val && val.later)); return;
      case "queue": queue(msg.reqId); return;
      case "focus": window.focus(); break;
    }
    setTimeout(() => push(true), 120);
    setTimeout(() => push(true), 600);
  }

  // -------------------------------------------------- content warnings
  // Videos YouTube marks "Viewer discretion is advised" (and age-restricted
  // ones, when signed in) stop on a warning; autoplay and playlists stop
  // there too. Open the video again the way YouTube's "I understand and wish
  // to proceed" does (contentCheckOk / racyCheckOk), and it plays.
  const CHECKS = /^(CONTENT_CHECK_REQUIRED|AGE_CHECK_REQUIRED|AGE_VERIFICATION_REQUIRED)$/;
  function playability(id) {
    const srcs = [];
    const r = call("getPlayerResponse");
    if (r.ok) srcs.push(r.v);
    try { const f = pageWin.document.querySelector("ytd-watch-flexy"); if (f) srcs.push(f.playerData, f.__data && f.__data.playerData); } catch (e) {}
    try { srcs.push(pageWin.ytInitialPlayerResponse); } catch (e) {}
    for (const pr of srcs) {
      try {
        if (!pr || !pr.playabilityStatus) continue;
        const vid = pr.videoDetails && pr.videoDetails.videoId;
        if (vid && vid !== id) continue;
        return String(pr.playabilityStatus.status || "");
      } catch (e) {}
    }
    return "";
  }
  // The warning on the page (when the player response cannot be read).
  function warningShown() {
    for (const b of document.querySelectorAll("#player button, #player-container button, ytd-watch-flexy button")) {
      if (visible(b) && /proceed|continua|продолж|înțeleg|inteleg/i.test(b.textContent || "")) return true;
    }
    return false;
  }
  let proceeded = "";
  function proceedWarning() {
    if (isMusic) return;
    const id = videoId();
    if (!id || proceeded === id) return;
    let u;
    try { u = new URL(location.href); } catch (e) { return; }
    if (!CHECKS.test(playability(id)) && !warningShown()) return;
    proceeded = id;
    if (u.searchParams.get("rco") === "1") return;   // already confirmed: never loop
    const list = u.searchParams.get("list") || "";
    const index = Math.max(0, (parseInt(u.searchParams.get("index"), 10) || 1) - 1);
    navigate(id, 0, list, index, true);
    setTimeout(play, 2500);
    setTimeout(() => push(true), 3000);
  }

  setInterval(() => { try { proceedWarning(); } catch (e) {} try { applyQuality(); } catch (e) {} push(false); }, 500);
  document.addEventListener("play", () => push(true), true);
  document.addEventListener("pause", () => push(true), true);
  document.addEventListener("volumechange", () => push(true), true);
  document.addEventListener("yt-navigate-finish", () => setTimeout(() => push(true), 300));
  window.addEventListener("pagehide", () => send({ type: "bye" }));

  return { handle, push, hello: () => ({ type: "hello", host: location.hostname, ua: navigator.userAgent }) };
}
