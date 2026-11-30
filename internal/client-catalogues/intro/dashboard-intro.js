(() => {
  const url = new URL(location.href);
  const isGuest = url.pathname === "/guest/";
  const isAdmin = url.pathname === "/" || url.pathname === "/index.html";
  const signedIn = isAdmin && url.searchParams.get("entry") === "sign-in";
  if (signedIn) {
    // Consume the successful sign-in marker before a reload can replay it.
    url.searchParams.delete("entry");
    history.replaceState(history.state, "", url);
  }
  const navigation = performance.getEntriesByType("navigation")[0];
  const catalogueLink = url.hash && !["#overview", "#packaging", "#suppliers"].includes(url.hash);
  if ((!isGuest && !isAdmin) || catalogueLink ||
      (navigation && navigation.type !== "navigate") || !("inert" in HTMLElement.prototype)) return;

  try {
    const sessionKey = "noble-dashboard-intro-mode";
    const mode = isGuest ? "guest" : "admin";
    if (!signedIn && sessionStorage.getItem(sessionKey) === mode) return;
    sessionStorage.setItem(sessionKey, mode);
  } catch {
    return;
  }

  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lifecycle = new AbortController();
  const options = { signal: lifecycle.signal };
  let video, content, skipLink, startTimer, holdTimer;

  function finish() {
    clearTimeout(failSafe);
    clearTimeout(startTimer);
    clearTimeout(holdTimer);
    lifecycle.abort();
    video?.pause();
    root.classList.remove("dashboard-intro-active", "dashboard-intro-ready", "dashboard-intro-exiting", "dashboard-intro-static");
    if (content) content.inert = false;
    if (skipLink) skipLink.inert = false;
    document.getElementById("dashboard-intro")?.remove();
  }

  function exit() {
    if (lifecycle.signal.aborted || root.classList.contains("dashboard-intro-exiting")) return;
    video?.pause();
    root.classList.add("dashboard-intro-exiting");
  }

  function showStatic() {
    if (lifecycle.signal.aborted ||
        root.classList.contains("dashboard-intro-static") ||
        root.classList.contains("dashboard-intro-exiting")) return;
    clearTimeout(startTimer);
    video?.pause();
    root.classList.add("dashboard-intro-static");
    holdTimer = setTimeout(exit, 120);
  }

  const failSafe = setTimeout(finish, reduce ? 400 : 7000);
  root.classList.add("dashboard-intro-active");
  document.addEventListener("DOMContentLoaded", () => {
    content = document.querySelector(".workspace");
    skipLink = document.querySelector(".skip");
    video = document.querySelector(".dashboard-intro-video");
    if (!content || !video) return finish();

    const lockup = document.querySelector(".dashboard-intro-lockup");
    lockup.src = lockup.dataset.src;
    content.inert = true;
    if (skipLink) skipLink.inert = true;
    root.classList.add("dashboard-intro-ready");
    if (reduce) return showStatic();

    video.addEventListener("playing", () => clearTimeout(startTimer), options);
    video.addEventListener("timeupdate", () => {
      // Match the homepage's final logo hold before the dissolve.
      if (video.currentTime >= 3.6) exit();
    }, options);
    video.addEventListener("ended", exit, options);
    video.addEventListener("error", showStatic, options);
    startTimer = setTimeout(showStatic, 1300);
    video.muted = true;
    video.src = video.dataset.src;
    video.play().catch(showStatic);
  }, { ...options, once: true });
  document.addEventListener("animationend", (event) => {
    if (event.target.id === "dashboard-intro" && event.animationName === "dashboard-intro-exit") finish();
  }, options);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") finish();
  }, options);
  addEventListener("pagehide", finish, options);
})();
