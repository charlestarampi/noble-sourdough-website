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

  /* ---------- Horizontal rail (category cards) ---------- */
  $$("[data-rail]").forEach((rail) => {
    const track = $(".rail-track", rail);
    const prev = $("[data-rail-prev]", rail), next = $("[data-rail-next]", rail);
    const step = () => track.clientWidth * 0.8;
    const update = () => {
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    };
    prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: reduce ? "auto" : "smooth" }));
    next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: reduce ? "auto" : "smooth" }));
    track.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    addEventListener("resize", update); update();
  });

  /* ---------- Reels: play in place ---------- */
  $$("[data-reel]").forEach((reel) => {
    const video = $("video", reel), button = $(".reel-play", reel);
    button.addEventListener("click", () => {
      $$("[data-reel] video").forEach((v) => { if (v !== video) { v.pause(); v.closest("[data-reel]").classList.remove("is-playing"); v.controls = false; } });
      reel.classList.add("is-playing");
      video.controls = true;
      video.play().then(() => video.focus()).catch(() => {
        reel.classList.remove("is-playing");
        video.controls = false;
        button.focus();
      });
    });
    video.addEventListener("ended", () => {
      if (document.activeElement === video) button.focus();
      reel.classList.remove("is-playing");
      video.controls = false;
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
    const category = $("[data-catalogue-category]", toolbar);
    const search = $("[data-catalogue-search]", toolbar);
    const count = $("[data-catalogue-count]", toolbar);
    const reset = $("[data-catalogue-reset]", toolbar);
    const empty = $("[data-catalogue-empty]", cat);
    const products = $$(".product", cat);
    const categories = $$("[data-category]", cat);
    const groups = $$("[data-group]", cat);
    const categoryIds = new Set(categories.map((item) => item.dataset.category));

    const apply = () => {
      const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let shown = 0;
      products.forEach((product) => {
        const inCategory = category.value === "all" || product.closest("[data-category]").dataset.category === category.value;
        product.hidden = !inCategory || !terms.every((term) => product.dataset.search.includes(term));
        if (!product.hidden) shown++;
      });
      categories.forEach((item) => { item.hidden = !$(".product:not([hidden])", item); });
      groups.forEach((item) => { item.hidden = !$("[data-category]:not([hidden])", item); });
      empty.hidden = shown !== 0;
      count.textContent = `${shown} product${shown === 1 ? "" : "s"}`;
      reset.disabled = category.value === "all" && !search.value;
    };

    const updateHash = () => {
      const url = new URL(location.href);
      url.hash = category.value === "all" ? "" : category.value;
      history.replaceState(history.state, "", url);
    };

    const syncFromHash = () => {
      let id;
      try { id = decodeURIComponent(location.hash.slice(1)); }
      catch { id = ""; }
      const productCategory = document.getElementById(id)?.closest(".product")?.closest("[data-category]");
      const linkedCategory = productCategory?.dataset.category;
      category.value = categoryIds.has(id) ? id : linkedCategory || "all";
      apply();
    };

    const showResults = () => {
      if (toolbar.getBoundingClientRect().bottom > cat.getBoundingClientRect().top) {
        cat.scrollIntoView({ block: "start" });
      }
    };
    category.addEventListener("change", () => {
      updateHash();
      apply();
      showResults();
    });
    search.addEventListener("input", apply);
    reset.addEventListener("click", () => {
      search.value = "";
      category.value = "all";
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

    const view = (part) => $(`[data-view-${part}]`, dialog);
    const stage = view("stage");
    const content = view("content");
    const gallery = view("gallery");
    const copy = $(".product-view-copy", content);
    const photoNav = view("photos");
    const previous = view("prev");
    const next = view("next");
    let items = [];
    let index = 0;
    let photos = [];
    let photoIndex = 0;
    let trigger;
    let swipe;

    const animate = (element, direction) => {
      if (reduce) return;
      element.getAnimations().forEach((animation) => animation.cancel());
      element.animate(
        [{ opacity: 0, transform: `translateX(${direction * 8}px)` }, { opacity: 1, transform: "none" }],
        { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    };

    const showPhoto = (direction = 0) => {
      const name = $("#product-view-name", dialog).textContent;
      if (photos.length) {
        const photo = document.createElement("img");
        photo.src = photos[photoIndex];
        photo.alt = photos.length === 1 ? name : `${name}, view ${photoIndex + 1} of ${photos.length}`;
        photo.draggable = false;
        stage.replaceChildren(photo);
      } else {
        const placeholder = $(".product-placeholder", items[index]).cloneNode(true);
        placeholder.removeAttribute("role");
        placeholder.removeAttribute("aria-label");
        stage.replaceChildren(placeholder);
      }
      photoNav.hidden = photos.length < 2;
      view("photo-count").textContent = `${photoIndex + 1} / ${photos.length}`;
      if (direction) animate(stage.firstElementChild, direction);
    };

    const showItem = (direction = 0) => {
      const item = items[index];
      const [code, size] = $$(".product-meta span", item);
      $("#product-view-name", dialog).textContent = $("h4", item).textContent;
      view("category").textContent = $(".cat-category-head h3", item.closest("[data-category]")).textContent;
      view("description").textContent = item.dataset.description;
      view("weight").textContent = $(".product-weight", item).textContent;
      view("code").textContent = code.textContent;
      view("size").textContent = size.textContent;
      view("allergens").textContent = $(".product-allergens", item).textContent;
      view("count").textContent = `${index + 1} / ${items.length}`;
      previous.disabled = next.disabled = items.length < 2;
      photos = JSON.parse(item.dataset.photos);
      photoIndex = 0;
      showPhoto(direction);
      if (direction) animate(copy, direction);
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
      content.scrollTop = 0;
    });
    view("close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      }
    });
    dialog.addEventListener("close", () => trigger.focus({ preventScroll: true }));
    previous.addEventListener("click", () => moveItem(-1));
    next.addEventListener("click", () => moveItem(1));
    view("photo-prev").addEventListener("click", () => movePhoto(-1));
    view("photo-next").addEventListener("click", () => movePhoto(1));
    dialog.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const direction = event.key === "ArrowLeft" ? -1 : 1;
      if (photoNav.contains(event.target)) movePhoto(direction);
      else moveItem(direction);
    });
    content.addEventListener("pointerdown", (event) => {
      const onPhoto = gallery.contains(event.target);
      if (!event.isPrimary || event.button !== 0 || event.target.closest("button")) return;
      if (event.pointerType === "mouse" && !onPhoto) return;
      swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, onPhoto };
      content.setPointerCapture(event.pointerId);
    });
    content.addEventListener("lostpointercapture", () => { swipe = null; });
    content.addEventListener("pointerup", (event) => {
      if (swipe?.id !== event.pointerId) return;
      const { x, y, onPhoto } = swipe;
      swipe = null;
      const dx = event.clientX - x;
      const dy = event.clientY - y;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
      const direction = dx < 0 ? 1 : -1;
      if (onPhoto && photos.length > 1) movePhoto(direction);
      else moveItem(direction);
    });
  }
})();
