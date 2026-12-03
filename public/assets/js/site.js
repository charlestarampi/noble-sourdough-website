// Noble Sourdough: motion and small interactions. No libraries.
// The site is complete without this file; it only adds movement and filters.
(() => {
  document.documentElement.classList.add("js");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  if (!reduce && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        target.classList.add("is-in");
        observer.unobserve(target);
      });
    }, { threshold: 0.12 });
    $$("[data-reveal]").forEach((element) => observer.observe(element));
  }

  /* ---------- Compact mobile navigation ---------- */
  const toggle = $(".menu-toggle");
  const navigation = $("#site-nav");
  if (toggle && navigation) {
    const mobile = matchMedia("(max-width: 820px)");
    const isOpen = () => toggle.getAttribute("aria-expanded") === "true";
    const setMenu = (open) => {
      document.body.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      $(".visually-hidden", toggle).textContent = open ? "Close menu" : "Menu";
    };
    toggle.addEventListener("click", () => setMenu(!isOpen()));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isOpen()) {
        setMenu(false);
        toggle.focus();
      }
    });
    const closeOutside = (event) => {
      if (isOpen() && !toggle.contains(event.target) && !navigation.contains(event.target)) setMenu(false);
    };
    document.addEventListener("click", closeOutside);
    document.addEventListener("focusin", closeOutside);
    navigation.addEventListener("click", (event) => {
      if (event.target.closest("a")) setMenu(false);
    });
    mobile.addEventListener("change", () => {
      if (!mobile.matches) setMenu(false);
    });
  }

  // Keep the original film paused until it can be seen. Native autoplay can be
  // declined by the browser, in which case the poster and play button remain.
  const film = $(".cinema-film");
  if (film) {
    const control = $(".film-control");
    const frame = $(".cinema");
    const header = $("[data-header]");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let enabled = !reduced.matches && !navigator.connection?.saveData;
    let visible = false;
    let failed = false;
    const sync = () => {
      if (!enabled || !visible || document.hidden || failed) {
        film.pause();
        return;
      }
      if (!film.hasAttribute("src")) {
        film.src = matchMedia("(max-width: 680px)").matches ? film.dataset.mobileSrc : film.dataset.src;
      }
      film.play().catch(() => { /* The button can retry on a user gesture. */ });
    };
    const updateControl = () => {
      control.classList.toggle("is-playing", !film.paused);
      control.setAttribute("aria-label", film.paused ? "Play bakery film" : "Pause bakery film");
    };
    control.hidden = false;
    control.addEventListener("click", () => { enabled = film.paused; sync(); });
    film.addEventListener("play", updateControl);
    film.addEventListener("pause", updateControl);
    film.addEventListener("error", () => {
      failed = true;
      control.hidden = true;
      film.removeAttribute("src");
      film.load();
    }, { once: true });
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio > 0.12;
      header.classList.toggle("past-film", !entry.isIntersecting && entry.boundingClientRect.top < 0);
      sync();
    }, { threshold: [0, 0.12, 0.18] });
    watch.observe(frame);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", () => { enabled = !reduced.matches && !navigator.connection?.saveData; sync(); });
    addEventListener("pagehide", () => film.pause());
    addEventListener("pageshow", sync);
  }

  const storyIndex = $(".range-index");
  if (storyIndex) {
    const links = $$("a", storyIndex);
    const items = links.map(link => document.getElementById(link.hash.slice(1)));
    const markCurrent = () => {
      const current = items.filter(item => item.getBoundingClientRect().top < innerHeight * 0.52).pop() || items[0];
      links.forEach((link, index) => {
        if (items[index] === current) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };
    const watch = new IntersectionObserver(markCurrent, { rootMargin: "-50% 0px -45% 0px" });
    items.forEach(item => watch.observe(item));
    markCurrent();
  }

  /* ---------- Horizontal rail (category cards) ---------- */
  $$("[data-rail]").forEach((rail) => {
    const track = $(".rail-track", rail);
    const prev = $("[data-rail-prev]", rail), next = $("[data-rail-next]", rail);
    const cards = [...track.children];
    const position = $(".rail-position", rail);
    const step = () => cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth;
    const update = () => {
      const left = track.getBoundingClientRect().left;
      const shown = cards.filter(card => {
        const box = card.getBoundingClientRect();
        return box.right > left + 8 && box.left < left + track.clientWidth - 8;
      });
      if (position && shown.length) position.textContent = (cards.indexOf(shown[0]) + 1) + "–" + (cards.indexOf(shown.at(-1)) + 1) + " / " + cards.length;
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    };
    prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: reduce ? "auto" : "smooth" }));
    next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: reduce ? "auto" : "smooth" }));
    track.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    let origin, scrollStart, dragged = false;
    track.addEventListener("dragstart", event => event.preventDefault());
    track.addEventListener("pointerdown", event => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      origin = event.clientX;
      scrollStart = track.scrollLeft;
      dragged = false;
    });
    track.addEventListener("pointermove", event => {
      if (origin == null || !event.buttons) return;
      const distance = event.clientX - origin;
      if (!dragged && Math.abs(distance) <= 6) return;
      if (!dragged) track.setPointerCapture(event.pointerId);
      dragged = true;
      track.classList.add("dragging");
      track.scrollLeft = scrollStart - distance;
    });
    const release = () => {
      if (origin == null) return;
      origin = null;
      const distance = track.scrollLeft - scrollStart;
      track.classList.remove("dragging");
      if (dragged && Math.abs(distance) > 36) {
        const stride = step();
        const count = Math.max(1, Math.round(Math.abs(distance) / stride));
        track.scrollTo({ left: scrollStart + Math.sign(distance) * count * stride, behavior: "instant" });
      }
    };
    track.addEventListener("pointerup", release);
    track.addEventListener("lostpointercapture", release);
    track.addEventListener("pointercancel", release);
    track.addEventListener("click", event => {
      if (dragged && event.detail) event.preventDefault();
      dragged = false;
    }, true);
    addEventListener("resize", update); update();
  });

  /* ---------- Videos: play in place ---------- */
  const players = $$("[data-reel]").map((reel) => ({
    reel, video: $("video", reel), button: $(".reel-play", reel),
  }));
  const setPlaying = ({ reel, video, button }, playing) => {
    reel.classList.toggle("is-playing", playing);
    video.controls = playing;
    button.inert = playing;
  };
  players.forEach((player) => {
    const { reel, video, button } = player;
    video.controls = false;
    button.hidden = false;
    button.addEventListener("click", () => {
      players.forEach((other) => {
        if (other === player) return;
        other.video.pause();
        setPlaying(other, false);
      });
      setPlaying(player, true);
      video.play().then(() => {
        if (reel.classList.contains("is-playing")) video.focus({ preventScroll: true });
      }).catch(() => {
        if (!reel.classList.contains("is-playing")) return;
        setPlaying(player, false);
        button.focus({ preventScroll: true });
      });
    });
    video.addEventListener("ended", () => {
      const wasFocused = document.activeElement === video;
      setPlaying(player, false);
      if (wasFocused) button.focus({ preventScroll: true });
    });
  });

  /* ---------- Contact: prepare a draft in the visitor's mail app ---------- */
  const contactForm = $("[data-contact-form]");
  if (contactForm) {
    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const details = new FormData(contactForm);
      const general = details.get("topic") === "general";
      const recipient = $(general ? "[data-contact-general]" : "[data-contact-orders]").href;
      const subject = general ? "General enquiry" : "Orders and wholesale enquiry";
      const name = [details.get("firstName").trim(), details.get("lastName").trim()].join(" ");
      const body = `${details.get("message").trim()}\r\n\r\n${name}\r\n${details.get("email").trim()}`;
      window.location.href = `${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });
    contactForm.hidden = false;
  }

  /* ---------- Catalogue: search, category, and recoverable empty state ---------- */
  const cat = $("[data-catalogue]");
  if (cat) {
    const toolbar = $("[data-catalogue-toolbar]");
    const picker = $("[data-catalogue-category]", toolbar);
    const trigger = $(".cat-category-trigger", picker);
    const selection = $("#catalogue-category-selection", trigger);
    const menu = $(".cat-category-menu", picker);
    const options = $$("[data-category-option]", menu);
    const search = $("[data-catalogue-search]", toolbar);
    const count = $("[data-catalogue-count]", toolbar);
    const reset = $("[data-catalogue-reset]", toolbar);
    const empty = $("[data-catalogue-empty]", cat);
    const products = $$(".product", cat);
    const categories = $$("[data-category]", cat);
    const groups = $$("[data-group]", cat);
    const categoryIds = new Set(categories.map((item) => item.dataset.category));
    let category = "all";

    const setCategory = (value) => {
      category = value;
      options.forEach((option) => {
        const selected = option.dataset.categoryOption === value;
        option.setAttribute("aria-selected", String(selected));
        if (selected) selection.textContent = option.textContent;
      });
    };

    const positionMenu = () => {
      if (menu.hidden) return;
      const rect = trigger.getBoundingClientRect();
      const below = innerHeight - rect.bottom - 16;
      const above = rect.top - ($("[data-header]")?.getBoundingClientRect().bottom ?? 0) - 16;
      const openUp = below < 240 && above > below;
      menu.classList.toggle("opens-up", openUp);
      menu.style.setProperty("--category-menu-space", `${Math.max(0, openUp ? above : below)}px`);
    };

    const closeMenu = (restoreFocus = false) => {
      menu.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      if (restoreFocus) trigger.focus({ preventScroll: true });
    };

    const focusOption = (option) => {
      option.focus({ preventScroll: true });
      option.scrollIntoView({ block: "nearest", inline: "nearest" });
    };

    const openMenu = () => {
      menu.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      positionMenu();
      focusOption($('[aria-selected="true"]', menu));
    };

    const apply = () => {
      const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let shown = 0;
      products.forEach((product) => {
        const inCategory = category === "all" || product.closest("[data-category]").dataset.category === category;
        product.hidden = !inCategory || !terms.every((term) => product.dataset.search.includes(term));
        if (!product.hidden) shown++;
      });
      categories.forEach((item) => { item.hidden = !$(".product:not([hidden])", item); });
      groups.forEach((item) => { item.hidden = !$("[data-category]:not([hidden])", item); });
      empty.hidden = shown !== 0;
      count.textContent = `${shown} product${shown === 1 ? "" : "s"}`;
      reset.disabled = category === "all" && !search.value;
    };

    const updateHash = () => {
      const url = new URL(location.href);
      url.hash = category === "all" ? "" : category;
      history.replaceState(history.state, "", url);
    };

    const syncFromHash = () => {
      let id;
      try { id = decodeURIComponent(location.hash.slice(1)); }
      catch { id = ""; }
      const productCategory = document.getElementById(id)?.closest(".product")?.closest("[data-category]");
      const linkedCategory = productCategory?.dataset.category;
      setCategory(categoryIds.has(id) ? id : linkedCategory || "all");
      apply();
    };

    const showResults = () => {
      if (toolbar.getBoundingClientRect().bottom > cat.getBoundingClientRect().top) {
        cat.scrollIntoView({ block: "start" });
      }
    };
    trigger.addEventListener("click", () => {
      if (menu.hidden) openMenu();
      else closeMenu(true);
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        openMenu();
      }
    });
    menu.addEventListener("keydown", (event) => {
      const index = options.indexOf(document.activeElement);
      let option;
      switch (event.key) {
        case "Escape":
          event.preventDefault();
          closeMenu(true);
          return;
        case "Tab":
          if (event.shiftKey) {
            event.preventDefault();
            closeMenu(true);
          }
          return;
        case "ArrowDown": option = options[Math.min(index + 1, options.length - 1)]; break;
        case "ArrowUp": option = options[Math.max(index - 1, 0)]; break;
        case "Home": option = options[0]; break;
        case "End": option = options.at(-1); break;
        default:
          if (/^[a-z]$/i.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
            const key = event.key.toLowerCase();
            option = [...options.slice(index + 1), ...options.slice(0, index + 1)]
              .find((item) => item.textContent.toLowerCase().startsWith(key));
          }
      }
      if (option) {
        event.preventDefault();
        focusOption(option);
      }
    });
    menu.addEventListener("click", (event) => {
      const option = event.target.closest("[data-category-option]");
      if (!option) return;
      setCategory(option.dataset.categoryOption);
      closeMenu(true);
      updateHash();
      apply();
      showResults();
    });
    picker.addEventListener("focusout", (event) => {
      if (!picker.contains(event.relatedTarget)) closeMenu();
    });
    document.addEventListener("pointerdown", (event) => {
      if (!menu.hidden && !picker.contains(event.target)) closeMenu();
    });
    addEventListener("scroll", positionMenu, { passive: true });
    addEventListener("resize", positionMenu);
    search.addEventListener("input", apply);
    reset.addEventListener("click", () => {
      search.value = "";
      setCategory("all");
      updateHash();
      search.focus({ preventScroll: true });
      apply();
      showResults();
    });

    toolbar.hidden = false;
    syncFromHash();
    addEventListener("hashchange", syncFromHash);
    initProductView(cat, products);
  }

  function initProductView(catalogue, products) {
    const dialog = $("[data-product-view]");
    if (!dialog || typeof dialog.showModal !== "function") return;

    const photoDialog = $("[data-product-photos]");
    const view = (part) => $(`[data-view-${part}]`, dialog);
    const gallery = (part) => $(`[data-photo-${part}]`, photoDialog);
    const stage = view("stage");
    const content = view("content");
    const copy = $(".product-view-copy", content);
    const enlarge = view("enlarge");
    const photoStage = gallery("stage");
    const previous = view("prev");
    const next = view("next");
    let items = [];
    let index = 0;
    let photos = [];
    let photoIndex = 0;
    let trigger;

    const animate = (element, direction) => {
      if (reduce) return;
      element.getAnimations().forEach((animation) => animation.cancel());
      element.animate(
        [{ opacity: 0, transform: `translateX(${direction * 8}px)` }, { opacity: 1, transform: "none" }],
        { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    };

    const productName = $("#product-view-name", dialog);
    const makePhoto = (position) => {
      const photo = document.createElement("img");
      photo.src = photos[position];
      photo.alt = photos.length === 1 ? productName.textContent :
        `${productName.textContent}, view ${position + 1} of ${photos.length}`;
      photo.draggable = false;
      return photo;
    };

    const showPhoto = (direction = 0) => {
      const photo = makePhoto(photoIndex);
      photoStage.replaceChildren(photo);
      gallery("count").textContent = `${photoIndex + 1} / ${photos.length}`;
      if (direction) animate(photo, direction);
    };

    const showItem = (direction = 0) => {
      const item = items[index];
      const [code, size] = $$(".product-meta span", item);
      productName.textContent = $("h4", item).textContent;
      view("category").textContent = $(".cat-category-head h3", item.closest("[data-category]")).textContent;
      view("description").textContent = item.dataset.description;
      view("weight").textContent = $(".product-weight", item).textContent;
      view("code").textContent = code.textContent;
      view("size").textContent = size.textContent;
      view("allergens").textContent = $(".product-allergens", item).textContent;
      view("count").textContent = `${index + 1} / ${items.length}`;
      previous.disabled = next.disabled = items.length < 2;
      photos = JSON.parse(item.dataset.photos);
      if (!photos.length && document.activeElement === enlarge) next.focus({ preventScroll: true });
      enlarge.hidden = !photos.length;
      const cover = photos.length ? makePhoto(0) : $(".product-placeholder", item).cloneNode(true);
      stage.replaceChildren(cover);
      if (direction) {
        animate(cover, direction);
        Array.from(copy.children).forEach((element) => animate(element, direction));
      }
    };

    const moveItem = (direction) => {
      if (items.length < 2) return;
      index = (index + direction + items.length) % items.length;
      showItem(direction);
    };
    const movePhoto = (direction) => {
      if (photos.length < 2) return;
      photoIndex = (photoIndex + direction + photos.length) % photos.length;
      showPhoto(direction);
    };

    products.forEach((item) => { $(".product-open", item).hidden = false; });
    catalogue.addEventListener("click", (event) => {
      const button = event.target.closest(".product-open");
      if (!button) return;
      trigger = button;
      items = products.filter((item) => !item.hidden);
      index = items.indexOf(button.closest(".product"));
      showItem();
      dialog.showModal();
      dialog.scrollTop = 0;
    });
    const closeFromBackdrop = (target) => target.addEventListener("click", (event) => {
      if (event.target !== target) return;
      const { left, right, top, bottom } = target.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right ||
          event.clientY < top || event.clientY > bottom) target.close();
    });
    closeFromBackdrop(dialog);
    closeFromBackdrop(photoDialog);
    view("close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => trigger.focus({ preventScroll: true }));
    previous.addEventListener("click", () => moveItem(-1));
    next.addEventListener("click", () => moveItem(1));
    enlarge.addEventListener("click", () => {
      photoIndex = 0;
      gallery("title").textContent = productName.textContent;
      gallery("nav").hidden = photos.length < 2;
      showPhoto();
      photoDialog.showModal();
    });
    gallery("close").addEventListener("click", () => photoDialog.close());
    photoDialog.addEventListener("close", () => enlarge.focus({ preventScroll: true }));
    gallery("prev").addEventListener("click", () => movePhoto(-1));
    gallery("next").addEventListener("click", () => movePhoto(1));

    const arrowKeys = (target, move) => target.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    });
    arrowKeys(dialog, moveItem);
    arrowKeys(photoDialog, movePhoto);

    const swipeOn = (surface, move) => {
      let swipe;
      surface.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary || event.button !== 0 || event.target.closest("button")) return;
        if (event.pointerType === "mouse" && surface === content) return;
        swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
        surface.setPointerCapture(event.pointerId);
      });
      surface.addEventListener("lostpointercapture", () => { swipe = null; });
      surface.addEventListener("pointerup", (event) => {
        if (swipe?.id !== event.pointerId) return;
        const dx = event.clientX - swipe.x;
        const dy = event.clientY - swipe.y;
        swipe = null;
        if (Math.abs(dx) >= 48 && Math.abs(dx) >= Math.abs(dy) * 1.35) move(dx < 0 ? 1 : -1);
      });
    };
    swipeOn(content, moveItem);
    swipeOn(photoStage, movePhoto);
  }
})();
