// Optional enhancement for the static site. The bakery, navigation and catalogue render first.
const motion = { entrance: 0.72, image: 0.88, scrub: 0.35, ease: "power3.out" };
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
  await loadLibrary("ScrollTrigger.min.js");
  if (version !== generation) return;
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  const context = gsap.context(() => {
    for (const heading of document.querySelectorAll(".page-hero h1:not(.about-badge-title), .cat-hero h1, .client-directory h1, .loaf-info h1, .contact-panel h1, .section-head h2, .statement-block .statement, .range-name, .client-showcase-heading h2, .footer-word")) {
      gsap.from(heading, { y: 13, opacity: 0.78, duration: motion.entrance, ease: motion.ease,
        scrollTrigger: { trigger: heading, start: "top 96%", once: true } });
    }
    const cinema = document.querySelector(".cinema");
    if (cinema && desktop.matches) {
      const exit = gsap.timeline({ scrollTrigger: {
        trigger: cinema, start: "top top", end: "bottom top", scrub: motion.scrub, invalidateOnRefresh: true
      } });
      exit.to(".cinema-title", { yPercent: -26, opacity: 0.3, ease: "none" }, 0)
        .to(".cinema-film", { scale: 1.035, ease: "none" }, 0)
        .to(".cinema-frame", { scale: 0.985, ease: "none" }, 0);
    }
    const craft = document.querySelector(".split .media-round");
    if (craft) {
      gsap.fromTo(craft, { clipPath: "inset(0% 0% 12% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: motion.image, ease: motion.ease,
        scrollTrigger: { trigger: craft.parentElement, start: "top 90%", once: true } });
    }
    if (desktop.matches) {
      for (const photo of document.querySelectorAll(".duo [data-parallax]")) {
        gsap.fromTo(photo, { yPercent: -2.2, scale: 1.06 }, { yPercent: 2.2, scale: 1.06, ease: "none",
          scrollTrigger: { trigger: photo.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
      }
    }
  });
  document.fonts?.ready.then(() => { if (active && generation === version) ScrollTrigger.refresh(); });
  dispose = () => context.revert();
}
const refresh = () => mount().catch(() => { /* Native scroll and static text remain available. */ });
preference.addEventListener("change", refresh);
desktop.addEventListener("change", refresh);
window.addEventListener("pagehide", () => { active = false; ++generation; dispose?.(); dispose = undefined; });
window.addEventListener("pageshow", event => { if (event.persisted) { active = true; refresh(); } });
refresh();
