// Optional enhancement for the static site. The bakery, navigation and catalogue render first.
const motion = { entrance: 0.72, image: 0.88, ease: "power3.out" };
const preference = matchMedia("(prefers-reduced-motion: no-preference)");
const desktop = matchMedia("(hover: hover) and (pointer: fine)");
let generation = 0;
let dispose;
let active = true;

// These official distributions use classic-script globals. Load them only when motion is enabled.
const libraries = new Map();
function loadLibrary(filename) {
  if (!libraries.has(filename)) {
    const script = document.createElement("script");
    script.src = new URL("./vendor/" + filename, import.meta.url).href;
    const ready = new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = () => { libraries.delete(filename); script.remove(); reject(new Error(filename)); };
    });
    libraries.set(filename, ready);
    document.head.append(script);
  }
  return libraries.get(filename);
}

async function mount() {
  const version = ++generation;
  dispose?.();
  dispose = undefined;
  if (!active || !preference.matches) return;
  await loadLibrary("gsap.min.js");
  await Promise.all([loadLibrary("ScrollTrigger.min.js"), desktop.matches && loadLibrary("lenis.min.js")]);
  if (version !== generation) return;
  const { gsap, ScrollTrigger, Lenis } = window;
  gsap.registerPlugin(ScrollTrigger);
  let lenis, tick;
  const lifecycle = new AbortController();
  const root = document.documentElement;
  const context = gsap.context(() => {
    for (const heading of document.querySelectorAll(".page-hero h1, .cat-hero h1, .client-directory h1, .loaf-info h1, .contact-panel h1, .section-head h2, .statement-block .statement, .range-name, .client-showcase-heading h2, .footer-word")) {
      gsap.from(heading, { y: 13, opacity: 0.78, duration: motion.entrance, ease: motion.ease,
        scrollTrigger: { trigger: heading, start: "top 96%", once: true } });
    }
    const craft = document.querySelector(".split .media-round");
    if (craft) {
      gsap.fromTo(craft, { clipPath: "inset(0% 0% 12% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: motion.image, ease: motion.ease,
        scrollTrigger: { trigger: craft.parentElement, start: "top 90%", once: true } });
    }
    if (desktop.matches) {
      for (const photo of document.querySelectorAll(".bakery-cover img, .duo [data-parallax]")) {
        gsap.fromTo(photo, { yPercent: -2.2, scale: 1.06 }, { yPercent: 2.2, scale: 1.06, ease: "none",
          scrollTrigger: { trigger: photo.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
      }
    }
  });
  if (desktop.matches && Lenis) {
    lenis = new Lenis({ autoRaf: false, lerp: 0.16, syncTouch: false, stopInertiaOnNavigate: true,
      prevent: el => el.matches("dialog, .cat-category-menu, .rail-track, .site-nav, textarea, select"),
      virtualScroll: () => !document.querySelector("dialog[open]") && !document.body.classList.contains("menu-open") && !root.classList.contains("home-intro-active")
    });
    // Cancel an in-flight wheel glide before native focus, anchor or dialog navigation.
    const resetInertia = () => lenis.reset();
    window.addEventListener("hashchange", resetInertia, { signal: lifecycle.signal });
    document.addEventListener("focusin", resetInertia, { signal: lifecycle.signal });
    lenis.on("scroll", ScrollTrigger.update);
    tick = seconds => lenis.raf(seconds * 1000);
    gsap.ticker.add(tick);
  }
  dispose = () => {
    lifecycle.abort();
    if (tick) gsap.ticker.remove(tick);
    lenis?.destroy();
    context.revert();
  };
}
const refresh = () => mount().catch(() => { /* Native scroll and static text remain available. */ });
preference.addEventListener("change", refresh);
desktop.addEventListener("change", refresh);
window.addEventListener("pagehide", () => { active = false; ++generation; dispose?.(); dispose = undefined; });
window.addEventListener("pageshow", event => { if (event.persisted) { active = true; refresh(); } });
refresh();
