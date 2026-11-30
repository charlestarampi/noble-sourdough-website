(() => {
  const id = (name) => document.getElementById(name);
  const element = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const dialog = id("product-detail");
  const detailTitle = id("detail-title");
  const detailScroll = id("detail-scroll");
  const packagingPane = id("product-packaging");
  const detailsButton = id("show-product-details");
  const packagingButton = id("view-packaging");
  const mobilePaneButton = id("mobile-detail-pane");
  const detailIdentity = id("detail-identity");
  const detailSku = id("detail-customer-sku");
  const detailHeader = detailIdentity.parentElement;
  const detailSpecs = detailSku.parentElement;
  const detailCopy = dialog.querySelector(".detail-copy");
  const detailDescription = dialog.querySelector(".detail-description");
  const detailBake = id("detail-bake");
  const mobileSummary = id("mobile-detail-summary");
  const skuReview = id("sku-review");
  const skuReviewToggle = id("sku-review-toggle");
  const skuNote = id("sku-note");
  const photoStage = id("detail-media");
  const photoControls = id("photo-controls");
  const photoViewer = id("product-photo-viewer");
  const photoTrigger = id("open-product-photos");
  const viewerStage = id("viewer-photo-stage");
  const viewerControls = id("viewer-photo-controls");
  const previousItem = id("previous-item");
  const nextItem = id("next-item");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const desktop = matchMedia("(min-width: 761px)");
  const mobileDetail = matchMedia("(max-width: 760px), (max-width: 950px) and (max-height: 500px) and (orientation: landscape)");
  const galleryEase = "cubic-bezier(.22, 1, .36, 1)";
  const grid = id("grid");
  const table = id("table-view");
  const rows = id("product-rows");
  const search = id("search");
  const sort = id("sort-products");
  const reset = id("reset-products");
  const sidebarToggle = id("sidebar-toggle");
  const overview = id("client-overview");
  const overviewTitle = id("client-overview-title");
  const overviewCount = id("client-overview-count");
  const clientDirectory = id("client-directory");
  const clientSearch = id("client-search");
  const clientRangePicker = id("client-range-picker");
  const clientRangeOptions = id("client-range-picker-options");
  const catalogueContent = id("catalogue-content");
  const overviewHash = "#overview";
  const informationPages = new Map([
    ["#packaging", id("packaging-guide")],
    ["#suppliers", id("packaging-suppliers")]
  ]);
  const productSection = id("profile-products");
  const clientSection = id("profile-clients");
  const packagingSection = id("profile-packaging");
  const supplierSection = id("profile-suppliers");
  const mobileAccount = id("mobile-account");
  const pageHeader = document.querySelector(".page-header");
  const profileActions = pageHeader.querySelector(".profile-actions");
  const feedback = id("item-feedback");
  const copySku = id("copy-customer-sku");
  const buttons = [...document.querySelectorAll("[data-filter]")];
  const viewButtons = [...document.querySelectorAll("[data-view]")];
  const clientMenu = id("client-menu");
  const clientMenuToggle = id("client-menu-toggle");
  const clientMenuSearch = id("client-menu-search");
  const clientSidebar = id("catalogue-nav");
  const pickerMenu = {
    options: id("client-menu-options"), catalogues: id("client-menu-catalogues"),
    title: id("client-menu-title"), back: id("client-menu-back"), rows: new Map()
  };
  const sidebarMenu = {
    options: id("client-list"), catalogues: id("client-sidebar-catalogues"),
    title: id("client-sidebar-title"), back: id("client-sidebar-back"), rows: new Map()
  };
  const clientMenus = [pickerMenu, sidebarMenu];
  const nativeClientPopover = typeof clientMenu.showPopover === "function";
  const rangePriority = new Map([
    ["careem-moonshot", 0],
    ["talabat-ultra-fresh", 1],
    ["talabat-just-sourdough", 2]
  ]);
  const fullyBakedExceptions = new Set(["gmg-frozen", "eatx", "adnh", "dunkin", "thriv", "bando", "raiz"]);
  const missingSkuButton = id("missing-skus");
  const order = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const settingsKey = "noble-product-profile-settings";
  let settings = {};
  try {
    settings = JSON.parse(sessionStorage.getItem(settingsKey)) || {};
  } catch {
    // Browsing and filtering still work when storage is unavailable.
  }
  const sectionScroll = new Map(Object.entries(settings.scroll || {}));
  history.scrollRestoration = "manual";
  let view = settings.view === "table" ? "table" : "cards";
  let ranges = [];
  let productionDay;
  let active;
  let filter = "all";
  let visibleProducts = [];
  let detailProducts = [];
  let detailIndex;
  let detailPhoto = 0;
  let photoDrag;
  let itemAnimation;
  let opener;
  let searchTimer;
  let feedbackTimer;
  let loading = false;
  let currentSection;
  let presentedHash;
  const profileLoader = id("profile-loading");
  const profileProgress = id("profile-loading-progress");
  const profilePercent = id("profile-loading-percent");
  const profileScope = location.pathname.startsWith("/guest/") ? "guest" : document.body.dataset.profileHistory;
  const viewedProfiles = new Set();
  let profileLoad;
  profileLoader.firstElementChild.prepend(id("client-overview-loading").querySelector(".catalogue-loader-mark").cloneNode(true));

  const clientDisplayName = (range) => range.client.toUpperCase();
  const normalizeSearch = (value) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const clientKeywords = (name, company, catalogues) =>
    normalizeSearch([name, company, ...catalogues.map((catalogue) => catalogue.label)].join(" "));
  const hasMissingSku = (product) => !product.internalSku || !product.customerSku;

  function productSpecs(product) {
    const size = product.dimensions?.valuesCm;
    const titleWeights = [...product.name.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(kg|g)\b/gi)];
    const namedWeight = titleWeights.length === 1 ? `${titleWeights[0][1]} ${titleWeights[0][2].toLowerCase()}` : "";
    return {
      dimensions: size ? `${size.join(" × ")} cm` : "",
      dimensionLabel: product.dimensions?.estimated ? "Est. dimensions (L × W × H)" : "Dimensions (L × W × H)",
      weight: product.weightG ? `${product.weightG} g` : namedWeight
    };
  }

  function photoImage(photo, alt, lazy = false) {
    const img = element("img");
    img.src = photo;
    img.alt = alt;
    if (lazy) img.loading = "lazy";
    img.decoding = "async";
    return img;
  }

  function closeProfileLoader() {
    if (!profileLoad) return;
    clearTimeout(profileLoad.timeout);
    profileLoad.animation?.cancel();
    profileLoad = null;
    if (profileLoader.open) profileLoader.close();
  }

  function finishProfileLoader(load) {
    if (profileLoad !== load || load.finished) return;
    load.finished = true;
    clearTimeout(load.timeout);
    viewedProfiles.add(load.key);
    if (profileScope) {
      try { localStorage.setItem(load.key, "1"); } catch {}
    }
    if (reducedMotion.matches) return closeProfileLoader();
    load.animation = profileLoader.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: galleryEase });
    load.animation.finished.then(() => {
      if (profileLoad === load) closeProfileLoader();
    }, () => {});
  }

  function loadProfile(range, product, images) {
    const identity = product
      ? ["product", range.id, product.internalSku || "", product.customerSku || "", product.name]
      : ["client", range.client];
    const key = `noble-profile-history-v1:${profileScope || "page"}:${JSON.stringify(identity)}`;
    if (viewedProfiles.has(key)) return;
    if (profileScope) {
      try { if (localStorage.getItem(key)) return; } catch {}
    }
    closeProfileLoader();
    const load = { key };
    profileLoad = load;
    const total = images.length + 2;
    let completed = 1; // The selected profile's catalogue data is already rendered.
    const showProgress = () => {
      const percent = Math.round(completed / total * 100);
      profileProgress.value = percent;
      profilePercent.textContent = `LOADING ${percent}%`;
    };
    showProgress();
    profileLoader.showModal();
    // Let the profile through if an image or optional packaging request is slow.
    load.timeout = setTimeout(() => finishProfileLoader(load), 1200);
    const tasks = images.map((image) => {
      image.loading = "eager";
      return image.decode();
    });
    tasks.push(window.NoblePackaging.preloadProfile(range, product));
    for (const task of tasks) {
      const settled = () => {
        if (profileLoad !== load || load.finished) return;
        completed++;
        showProgress();
        if (completed === total) finishProfileLoader(load);
      };
      task.then(settled, settled);
    }
  }

  profileLoader.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (profileLoad) finishProfileLoader(profileLoad);
  });

  function productCard(product) {
    const card = id("product-card").content.firstElementChild.cloneNode(true);
    const button = card.querySelector("button");
    button.setAttribute("aria-label", `View ${product.name}`);
    if (product.photos.length) {
      card.querySelector(".card-media").replaceChildren(photoImage(product.photos[0], "", true));
    }
    card.querySelector(".card-title").textContent = product.name;
    const { dimensions, dimensionLabel, weight } = productSpecs(product);
    const rows = [["Internal SKU", product.internalSku], ["Customer SKU", product.customerSku]];
    if (weight) rows.push(["Weight", weight]);
    rows.push([dimensionLabel, dimensions || "—"]);
    const specs = rows.map(([label, value], index) => {
      const row = element("span");
      if (index === 1) row.className = "card-customer-sku";
      const field = element("strong");
      if (index < 2) {
        renderSku(field, value, index === 1);
      } else {
        field.textContent = value;
      }
      row.append(element("span", label), field);
      return row;
    });
    card.querySelector(".card-specs").replaceChildren(...specs);
    button.addEventListener("click", (event) => openProduct(product, button, event.detail > 0));
    return card;
  }

  function productRow(product) {
    const row = element("tr");
    const heading = element("th");
    heading.scope = "row";
    const button = element("button");
    button.type = "button";
    button.className = "row-product";
    button.setAttribute("aria-haspopup", "dialog");
    const thumbnail = element("span");
    thumbnail.className = "row-thumbnail";
    thumbnail.setAttribute("aria-hidden", "true");
    if (product.photos.length) thumbnail.append(photoImage(product.photos[0], "", true));
    else thumbnail.textContent = "—";
    button.append(thumbnail, element("span", product.name));
    button.addEventListener("click", (event) => openProduct(product, button, event.detail > 0));
    heading.append(button);
    const customerSku = element("td");
    const internalSku = element("td");
    const customerValue = element("span");
    renderSku(customerValue, product.customerSku, true);
    customerSku.append(customerValue);
    renderSku(internalSku, product.internalSku);
    const { weight, dimensions } = productSpecs(product);
    const size = dimensions && product.dimensions?.estimated ? `Est. ${dimensions}` : dimensions;
    row.append(heading, customerSku, internalSku, element("td", weight || "—"), element("td", size || "—"));
    return row;
  }

  function renderSku(field, value, customer = false) {
    field.textContent = value || "Missing";
    field.classList.toggle("sku-missing", !value);
    field.classList.toggle("customer-sku-box", customer && Boolean(value));
  }

  function saveSettings() {
    if (active) {
      settings.ranges ??= {};
      settings.ranges[active.id] = { search: search.value, filter, sort: sort.value };
    }
    settings.view = view;
    settings.scroll = Object.fromEntries(sectionScroll);
    try {
      sessionStorage.setItem(settingsKey, JSON.stringify(settings));
    } catch {
      // The current session can still retain settings in memory.
    }
  }

  function syncControls() {
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.filter === filter)));
    viewButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === view)));
  }

  function syncSidebar() {
    const collapsed = desktop.matches && settings.sidebarCollapsed !== false;
    document.querySelector(".workspace").classList.toggle("sidebar-collapsed", collapsed);
    clientSidebar.inert = collapsed;
    sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
    const label = collapsed ? "Show client catalogues" : "Hide client catalogues";
    sidebarToggle.setAttribute("aria-label", label);
    sidebarToggle.title = label;
  }

  function matchesFilter(product, selectedFilter) {
    if (selectedFilter === "missing-sku") return hasMissingSku(product);
    if (selectedFilter === "with") return product.photos.length > 0;
    if (selectedFilter === "review") {
      return hasMissingSku(product) || !product.photos.length || product.photoReview ||
        !product.skuSource || (!product.productionSku && product.duplicateCustomerSku) || Boolean(product.skuNote) ||
        Boolean(product.dimensions?.note);
    }
    return true;
  }

  function renderProducts(animate = true) {
    if (!active) return;
    const query = normalizeSearch(search.value).trim().split(/\s+/).filter(Boolean);
    const matches = active.products.filter((product) => {
      const skus = [product.internalSku, product.customerSku, product.productionSku, product.productCode].filter(Boolean);
      const reference = normalizeSearch([product.name, ...skus, active.client, active.label].join(" "));
      const skuReferences = skus.map((sku) => normalizeSearch(String(sku)).replace(/[^a-z0-9]/g, ""));
      return query.every((word) => {
        const compact = word.replace(/[^a-z0-9]/g, "");
        return reference.includes(word) || (compact && skuReferences.some((sku) => sku.includes(compact)));
      });
    });
    missingSkuButton.querySelector(".filter-label").textContent = `Missing SKUs (${matches.filter(hasMissingSku).length})`;
    const products = matches.filter((product) => matchesFilter(product, filter));
    if (sort.value === "name-asc") products.sort((a, b) => order.compare(a.name, b.name));
    if (sort.value === "name-desc") products.sort((a, b) => order.compare(b.name, a.name));
    if (sort.value === "customer-sku") products.sort((a, b) =>
      Number(!a.customerSku) - Number(!b.customerSku) || order.compare(a.customerSku || "", b.customerSku || ""));
    const hasProducts = products.length > 0;
    const showTable = view === "table";
    const viewChanged = (showTable ? table : grid).hidden;
    const productsChanged = products.length !== visibleProducts.length || products.some((product, index) => product !== visibleProducts[index]);
    visibleProducts = products;
    grid.hidden = !hasProducts || showTable;
    table.hidden = !hasProducts || !showTable;
    if (hasProducts && (viewChanged || productsChanged)) {
      const target = showTable ? rows : grid;
      target.replaceChildren(...products.map(showTable ? productRow : productCard));
      if (!reducedMotion.matches && animate) (showTable ? table : grid).animate([{ opacity: .62 }, { opacity: 1 }], { duration: 170, easing: galleryEase });
    }
    const empty = id("empty");
    empty.hidden = hasProducts;
    empty.firstElementChild.textContent = active.products.length
      ? "No products match your search or filters."
      : "This catalogue has no products yet.";
    reset.hidden = !search.value && filter === "all" && sort.value === "source";
    const count = `${products.length} of ${active.products.length} items`;
    if (id("results").textContent !== count) id("results").textContent = count;
  }

  function selectRange(range) {
    if (active === range) return false;
    if (active) {
      clearTimeout(searchTimer);
      saveSettings();
    }
    active = range;
    const hasRangeName = range.client !== range.label;
    id("client-label").textContent = hasRangeName ? clientDisplayName(range) : "Client catalogue";
    id("range-title").textContent = hasRangeName ? range.label : clientDisplayName(range);
    const fromBom = range.source === "bom";
    const additions = range.products.filter((product) => product.catalogueOnly).length;
    const additionalItems = additions ? ` + ${additions} catalogue item${additions === 1 ? "" : "s"}` : "";
    id("catalogue-source").textContent = fromBom
      ? `BOM reference · No allocation shown for this range on ${productionDay}`
      : `Production sheet · ${productionDay}${additionalItems}`;
    id("total").textContent = range.products.length;
    id("photos-total").textContent = range.products.filter((product) => product.photos.length).length;
    const saved = settings.ranges?.[range.id];
    search.value = saved?.search || "";
    filter = buttons.some((button) => button.dataset.filter === saved?.filter) ? saved.filter : "all";
    sort.value = saved?.sort || "source";
    if (!sort.value) sort.value = "source";
    syncControls();
    renderProducts();
    return true;
  }

  function onRangeHash() {
    if (dialog.open && !window.NoblePackaging.canLeaveProduct()) {
      history.replaceState(history.state, "", `${location.pathname}${location.search}${presentedHash || ""}`);
      return;
    }
    if (dialog.open) dialog.close();
    const route = location.hash || overviewHash;
    const showOverview = route === overviewHash;
    const informationPage = informationPages.get(route);
    const showDirectory = showOverview || Boolean(informationPage);
    const rangeId = showDirectory ? active?.id ?? settings.selectedClientRange : route.slice(1);
    const range = ranges.find((entry) => entry.id === rangeId) || ranges[0];
    const nextSection = showDirectory ? route : range?.id ?? "products";
    const sectionChanged = nextSection !== currentSection;
    if (sectionChanged) closeProfileLoader();
    if (sectionChanged && currentSection) sectionScroll.set(currentSection, window.scrollY);
    currentSection = nextSection;
    presentedHash = location.hash;
    if (range) selectRange(range);
    overview.hidden = !showOverview;
    catalogueContent.hidden = showDirectory;
    for (const page of informationPages.values()) page.hidden = page !== informationPage;
    for (const tab of [productSection, clientSection, packagingSection, supplierSection]) tab.removeAttribute("aria-current");
    const section = { [overviewHash]: clientSection, "#packaging": packagingSection, "#suppliers": supplierSection }[route] || productSection;
    section.setAttribute("aria-current", "page");
    if (!showDirectory && active) settings.selectedClientRange = active.id;
    saveSettings();
    for (const menu of clientMenus) {
      menu.options.querySelector("[aria-current]")?.removeAttribute("aria-current");
      const currentClient = menu.rows.get(selectedCatalogue());
      currentClient?.setAttribute("aria-current", !showDirectory && currentClient.matches("a") ? "location" : "true");
    }
    if (!sidebarMenu.catalogues.hidden) showClientMenuOptions(sidebarMenu);
    closeClientMenu();
    if (clientRangePicker.open) clientRangePicker.close();
    mobileAccount.open = false;
    if (sectionChanged) {
      const heading = informationPage?.querySelector("h1") || (showOverview ? overviewTitle : id("range-title"));
      const scroll = sectionScroll.get(nextSection) || 0;
      heading.focus({ preventScroll: true });
      window.scrollTo(0, scroll);
      const loaded = route === "#packaging" ? window.NoblePackaging.openGuide() :
        route === "#suppliers" ? window.NoblePackaging.openSuppliers() : null;
      if (scroll && loaded) {
        const position = window.scrollY;
        loaded.then(() => {
          if (currentSection === nextSection && window.scrollY === position) window.scrollTo(0, scroll);
        });
      }
    }
    if (sectionChanged && !showDirectory && range) {
      const photos = (view === "table" ? rows : grid).querySelectorAll("img");
      loadProfile(range, null, Array.from(photos).slice(0, 4));
    }
  }

  function selectedCatalogue() {
    return catalogueContent.hidden ? settings.selectedClientRange : active?.id;
  }

  function renderRangeOptions(companies, logos) {
    const production = [], otherClients = [];
    for (const client of companies) {
      const catalogues = client[1];
      const group = catalogues.some((range) => range.source === "production") ? production : otherClients;
      group.push(client);
    }
    for (const menu of clientMenus) {
      menu.options.replaceChildren();
      menu.rows.clear();
      for (const [clients, label] of [[production, "Production"], [otherClients, ""]]) {
        if (!clients.length) continue;
        const group = element("div");
        group.className = "client-menu-group";
        if (label) group.append(element("h3", label));
        for (const [company, catalogues] of clients) {
          const [range] = catalogues;
          const name = overviewClientName(company);
          const grouped = catalogues.length > 1;
          const item = clientMenuRow(grouped ? "button" : "a", name, grouped
            ? `${catalogues.length} catalogues`
            : range.label === company ? countProducts(range) : range.label);
          item.dataset.keywords = clientKeywords(name, company, catalogues);
          const image = element("span");
          image.className = "client-menu-logo";
          const logo = logos.get(company);
          const imagePath = logo ? `assets/client-logo-${logo}.webp` : range.products.find((product) => product.photos.length)?.photos[0];
          if (imagePath) image.append(photoImage(imagePath, "", true));
          item.prepend(image);
          if (grouped) {
            item.type = "button";
            item.setAttribute("aria-controls", menu.catalogues.id);
            item.addEventListener("click", () => openClientMenuCatalogues(menu, name, catalogues, item));
          } else {
            item.href = `#${range.id}`;
          }
          group.append(item);
          catalogues.forEach(({ id }) => menu.rows.set(id, item));
        }
        menu.options.append(group);
      }
    }
  }

  function countProducts(range) {
    const { length } = range.products;
    return `${length} ${length === 1 ? "product" : "products"}`;
  }

  function clientMenuRow(tag, title, subtitle) {
    const item = element(tag);
    item.className = "client-menu-link";
    const copy = element("span");
    copy.className = "client-menu-copy";
    copy.append(element("strong", title), element("small", subtitle));
    const arrow = element("span");
    arrow.className = "client-menu-arrow";
    arrow.setAttribute("aria-hidden", "true");
    item.append(copy, arrow);
    return item;
  }

  function focusClientMenuRow(list) {
    const item = list.querySelector("[aria-current]:not([hidden])") || list.querySelector(".client-menu-link:not([hidden])");
    item?.focus({ preventScroll: true });
    item?.scrollIntoView({ block: "nearest" });
  }

  function openClientMenuCatalogues(menu, company, catalogues, trigger) {
    menu.parent = trigger;
    const selected = selectedCatalogue();
    menu.catalogues.replaceChildren(...catalogues.map((range) => {
      const item = clientMenuRow("a", range.label, countProducts(range));
      item.href = `#${range.id}`;
      if (range.id === selected) item.setAttribute("aria-current", catalogueContent.hidden ? "true" : "location");
      return item;
    }));
    menu.title.textContent = `${company} catalogues`;
    menu.options.hidden = true;
    if (menu === pickerMenu) {
      clientMenuSearch.parentElement.hidden = true;
      id("client-menu-empty").hidden = true;
    }
    menu.back.hidden = false;
    menu.catalogues.hidden = false;
    focusClientMenuRow(menu.catalogues);
  }

  function showClientMenuOptions(menu, restoreFocus = false) {
    menu.title.textContent = "Client catalogues";
    menu.catalogues.hidden = true;
    menu.back.hidden = true;
    menu.options.hidden = false;
    if (menu === pickerMenu) {
      clientMenuSearch.parentElement.hidden = false;
      filterClientMenu();
    }
    if (restoreFocus) menu.parent?.focus();
    menu.parent = null;
  }

  function filterClientMenu() {
    const query = normalizeSearch(clientMenuSearch.value).trim().split(/\s+/);
    let matches = 0;
    for (const group of pickerMenu.options.children) {
      let count = 0;
      for (const row of group.querySelectorAll(".client-menu-link")) {
        row.hidden = !query.every((term) => row.dataset.keywords.includes(term));
        if (!row.hidden) count++;
      }
      group.hidden = !count;
      matches += count;
    }
    id("client-menu-empty").hidden = matches > 0;
  }

  function chooseClientCatalogue(company, catalogues) {
    id("client-range-picker-title").textContent = `${company} catalogues`;
    clientRangeOptions.replaceChildren(...catalogues.map((range) => {
      const row = element("li");
      const link = element("a");
      link.href = `#${range.id}`;
      const total = range.products.length;
      link.append(element("span", range.label), element("small", `${total} ${total === 1 ? "item" : "items"}`));
      row.append(link);
      return row;
    }));
    clientRangePicker.showModal();
  }

  const overviewBrandNames = new Map([
    ["ADNH", "ADNH"],
    ["DUNKIN", "Dunkin'"],
    ["EATX", "EATX"],
    ["GMG", "GMG"],
    ["Noble Cafe", "Noble Café"],
    ["WHFIT", "Warehouse Fitness"]
  ]);

  function overviewClientName(company) {
    return overviewBrandNames.get(company) ?? company.toLowerCase().replace(/(^|\s)\p{L}/gu, (first) => first.toUpperCase());
  }

  function renderClientOverview(companies, logos) {
    const clients = [...companies.entries()].sort(([a], [b]) => order.compare(overviewClientName(a), overviewClientName(b)));
    const cards = clients.map(([company, catalogues]) => {
      const name = overviewClientName(company);
      const card = element("li");
      card.dataset.keywords = clientKeywords(name, company, catalogues);
      const [first] = catalogues;
      const tile = element(catalogues.length === 1 ? "a" : "button");
      tile.className = "client-tile";
      const art = element("span");
      art.className = "client-tile-photo";
      const logo = logos.get(company);
      if (logo) {
        const image = photoImage(`assets/client-logo-${logo}.webp`, "", true);
        image.className = "client-tile-logo";
        art.append(image);
      } else {
        const photo = catalogues.flatMap((range) => range.products).find((product) => product.photos.length)?.photos[0];
        if (photo) art.append(photoImage(photo, "", true));
      }
      const caption = element("span");
      caption.className = "client-tile-caption";
      caption.append(element("strong", name));
      if (catalogues.length === 1) {
        tile.href = `#${first.id}`;
      } else {
        tile.type = "button";
        tile.setAttribute("aria-haspopup", "dialog");
        caption.append(element("small", `${catalogues.length} catalogues`));
        tile.addEventListener("click", () => chooseClientCatalogue(name, catalogues));
      }
      tile.append(art, caption);
      card.append(tile);
      return card;
    });
    clientDirectory.replaceChildren(...cards);
    id("client-directory-search").hidden = !cards.length;
    filterClientDirectory();
  }

  function filterClientDirectory() {
    const terms = normalizeSearch(clientSearch.value).trim().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const card of clientDirectory.children) {
      card.hidden = !terms.every((term) => card.dataset.keywords.includes(term));
      if (!card.hidden) count++;
    }
    const total = clientDirectory.children.length;
    const summary = total === 0 ? "No client catalogues available." :
      terms.length === 0 ? `${total} clients · ${ranges.length} catalogues` :
      count === 0 ? "No clients match your search." : `${count} of ${total} clients`;
    if (overviewCount.textContent !== summary) overviewCount.textContent = summary;
  }

  function renderPhoto(direction = 0) {
    const { photos, name } = detailProducts[detailIndex];
    const photo = photos[detailPhoto];
    const stage = photoViewer.open ? viewerStage : photoStage;
    const controls = photoViewer.open ? viewerControls : photoControls;
    const index = id(photoViewer.open ? "viewer-photo-index" : "photo-index");
    const outgoing = stage.querySelector(".current-photo");
    const slide = photo ? photoImage(photo, name) : element("span", "Photo pending");
    slide.className = photo ? "current-photo" : "placeholder";
    slide.draggable = false;
    stage.replaceChildren(slide);
    controls.hidden = photos.length < 2;
    index.textContent = photo ? `${detailPhoto + 1} / ${photos.length}` : "";
    if (photoViewer.open) viewerStage.classList.toggle("can-swipe", photos.length > 1);
    else photoTrigger.hidden = !photo;
    if (!direction || reducedMotion.matches || !outgoing) return;

    outgoing.className = "outgoing-photo";
    outgoing.setAttribute("aria-hidden", "true");
    stage.prepend(outgoing);
    const options = { duration: 200, easing: galleryEase, fill: "both" };
    const departure = outgoing.animate([
      { opacity: 1, transform: outgoing.style.transform || "translateX(0)" },
      { opacity: 0, transform: `translateX(${direction * -22}%)` },
    ], options);
    departure.finished.then(() => outgoing.remove(), () => outgoing.remove());
    slide.animate([
      { opacity: 0, transform: `translateX(${direction * 20}%) scale(.98)` },
      { opacity: 1, transform: "translateX(0) scale(1)" },
    ], { ...options, fill: "none" });
  }

  function movePhoto(offset) {
    const total = detailProducts[detailIndex].photos.length;
    if (total < 2 || photoDrag) return false;
    detailPhoto = (detailPhoto + offset + total) % total;
    renderPhoto(offset);
    return true;
  }

  function moveItem(offset) {
    if (window.NoblePackaging.isEditingAssignments()) return false;
    const index = detailIndex + offset;
    if (index < 0 || index >= detailProducts.length || photoDrag) return false;
    detailIndex = index;
    renderDetail();
    loadProfile(active, detailProducts[detailIndex], Array.from(photoStage.querySelectorAll(".current-photo")));
    if (!packagingPane.hidden) window.NoblePackaging.openProduct(active, detailProducts[detailIndex]);
    else if (!reducedMotion.matches) {
      itemAnimation = detailCopy.animate([
        { opacity: .72, transform: `translateX(${offset * 8}px)` },
        { opacity: 1, transform: "translateX(0)" },
      ], { duration: 180, easing: galleryEase });
    }
    return true;
  }

  function finishPhotoDrag(event, completed, onSwipe) {
    if (photoDrag?.id !== event.pointerId) return;
    const { startX, startY, slide } = photoDrag;
    photoDrag = null;
    event.currentTarget.classList.remove("is-dragging");
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    const swiped = completed && Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.35;
    if (swiped && onSwipe(dx < 0 ? 1 : -1)) return;
    const offset = slide.style.transform;
    slide.style.transform = "";
    if (offset && !reducedMotion.matches) {
      slide.animate([{ transform: offset }, { transform: "translateX(0)" }],
                    { duration: 160, easing: galleryEase });
    }
  }

  function bindPhotoSwipe(stage, onSwipe) {
    stage.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0 || !stage.classList.contains("can-swipe")) return;
      if (stage === photoStage && mobileDetail.matches) return;
      const slide = stage.querySelector(".current-photo, .placeholder");
      slide.getAnimations().forEach((animation) => animation.cancel());
      photoDrag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, slide };
      stage.classList.add("is-dragging");
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener("pointermove", (event) => {
      if (photoDrag?.id !== event.pointerId || reducedMotion.matches) return;
      const dx = event.clientX - photoDrag.startX;
      const dy = event.clientY - photoDrag.startY;
      if (Math.abs(dx) <= Math.abs(dy)) return;
      const offset = Math.max(-84, Math.min(84, dx * .45));
      photoDrag.slide.style.transform = `translateX(${offset}px)`;
    });
    stage.addEventListener("pointerup", (event) => finishPhotoDrag(event, true, onSwipe));
    stage.addEventListener("pointercancel", (event) => finishPhotoDrag(event, false, onSwipe));
    stage.addEventListener("lostpointercapture", (event) => finishPhotoDrag(event, false, onSwipe));
  }

  function renderDetail() {
    itemAnimation?.cancel();
    const product = detailProducts[detailIndex];
    detailPhoto = 0;
    const clientName = clientDisplayName(active);
    const rangeName = active.client === active.label ? clientName : `${clientName} · ${active.label}`;
    id("detail-range").textContent = rangeName;
    detailTitle.textContent = product.name;
    const { dimensions, weight } = productSpecs(product);
    const bakeStatus = fullyBakedExceptions.has(active.id) ? product.bakeStatus?.trim() : "Fully baked";
    const description = product.description?.trim();
    const allergens = Array.isArray(product.allergens)
      ? product.allergens.map((allergen) => allergen.trim()).filter(Boolean).join(", ")
      : product.allergens?.trim();
    const productCode = product.productCode?.trim();
    id("detail-bake-label").hidden = Boolean(bakeStatus);
    id("detail-bake-status").textContent = bakeStatus || "N/A";
    id("detail-description-label").hidden = Boolean(description);
    id("detail-description").textContent = description || "N/A";
    id("detail-weight").textContent = weight || "N/A";
    id("dimension-label").textContent = product.dimensions?.estimated ? "Estimated size" : "Size";
    id("dimension-value").textContent = dimensions || "N/A";
    id("detail-code-label").textContent = productCode ? "Product code" : "Internal SKU";
    id("internal-sku").textContent = productCode || product.internalSku || "N/A";
    id("detail-allergens").textContent = allergens || "N/A";
    id("client-sku").textContent = product.customerSku || "N/A";
    copySku.hidden = !product.customerSku;
    const note = product.skuNote?.trim();
    setSkuReviewOpen(false);
    skuNote.textContent = note || "";
    skuReviewToggle.disabled = !note;
    skuReviewToggle.setAttribute("aria-label", note ? "SKU review note" : "No SKU review note");
    renderPhoto();
    const total = detailProducts.length;
    photoStage.classList.toggle("can-swipe", total > 1);
    id("item-controls").hidden = total < 2;
    id("item-index").textContent = `${detailIndex + 1} / ${total}`;
    previousItem.setAttribute("aria-disabled", String(detailIndex === 0));
    nextItem.setAttribute("aria-disabled", String(detailIndex === total - 1));
    detailScroll.scrollTop = 0;
  }

  function openProduct(product, button, fromPointer) {
    opener = button;
    detailProducts = visibleProducts;
    detailIndex = detailProducts.indexOf(product);
    setProductPane(false);
    renderDetail();
    // Keep pointer-triggered focus on the dialog instead of its close button.
    dialog.toggleAttribute("autofocus", fromPointer);
    dialog.showModal();
    if (fromPointer && document.activeElement !== dialog) dialog.focus({ preventScroll: true });
    loadProfile(active, product, Array.from(photoStage.querySelectorAll(".current-photo")));
  }

  function closeProduct() {
    if (!dialog.open || dialog.hasAttribute("data-closing")) return;
    if (!window.NoblePackaging.canLeaveProduct()) return;
    if (reducedMotion.matches) {
      dialog.close();
      return;
    }
    dialog.setAttribute("data-closing", "");
    const exit = dialog.getAnimations().find((animation) => animation.animationName === "modal-out");
    if (exit) exit.finished.then(() => dialog.close(), () => {});
    else dialog.close();
  }

  function showFeedback(message, type) {
    clearTimeout(feedbackTimer);
    feedback.textContent = message;
    feedback.dataset.type = type;
    feedback.dataset.visible = "true";
    feedbackTimer = setTimeout(() => delete feedback.dataset.visible, 3200);
  }

  function updateProducts() {
    clearTimeout(searchTimer);
    syncControls();
    renderProducts();
    saveSettings();
  }

  buttons.forEach((button) => button.addEventListener("click", () => {
    filter = button.dataset.filter;
    updateProducts();
  }));
  viewButtons.forEach((button) => button.addEventListener("click", () => {
    view = button.dataset.view;
    updateProducts();
  }));
  sort.addEventListener("change", updateProducts);
  search.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(updateProducts, 120);
  });
  reset.addEventListener("click", () => {
    filter = "all";
    sort.value = "source";
    search.value = "";
    updateProducts();
    search.focus();
  });
  sidebarToggle.addEventListener("click", () => {
    settings.sidebarCollapsed = settings.sidebarCollapsed === false;
    syncSidebar();
    saveSettings();
  });
  desktop.addEventListener("change", () => {
    syncSidebar();
    closeClientMenu();
  });
  if (profileActions) {
    mobileAccount.append(profileActions);
    mobileAccount.hidden = false;
  }
  syncSidebar();
  function jumpTo(target) {
    target.focus({ preventScroll: true });
    const behavior = reducedMotion.matches ? "auto" : "smooth";
    target.scrollIntoView({ block: "start", behavior });
  }
  productSection.addEventListener("click", () => {
    if (!active) return;
    if (catalogueContent.hidden) location.hash = active.id;
    else jumpTo(id("range-title"));
  });
  function placeProductDetails() {
    const identity = mobileDetail.matches
      ? (packagingPane.hidden ? mobileSummary : id("packaging-detail-identity"))
      : detailHeader;
    const sku = mobileDetail.matches ? id("mobile-detail-sku") : detailSpecs;
    if (detailIdentity.parentElement !== identity) {
      if (identity === mobileSummary) identity.insertBefore(detailIdentity, detailBake.parentElement === identity ? detailBake : null);
      else identity.prepend(detailIdentity);
    }
    if (mobileDetail.matches && detailBake.parentElement !== mobileSummary) mobileSummary.append(detailBake);
    if (!mobileDetail.matches && detailBake.parentElement !== detailCopy) detailCopy.insertBefore(detailBake, detailDescription);
    if (detailSku.parentElement !== sku) sku.append(detailSku);
  }
  mobileDetail.addEventListener("change", placeProductDetails);

  function setProductPane(showPackaging) {
    setSkuReviewOpen(false);
    packagingPane.hidden = !showPackaging;
    detailScroll.hidden = showPackaging;
    detailsButton.setAttribute("aria-pressed", String(!showPackaging));
    packagingButton.setAttribute("aria-pressed", String(showPackaging));
    mobilePaneButton.textContent = showPackaging ? "Product details" : "View Packaging";
    mobilePaneButton.setAttribute("aria-controls", (showPackaging ? detailScroll : packagingPane).id);
    placeProductDetails();
  }
  function showProductDetails() {
    if (packagingPane.hidden || !window.NoblePackaging.canLeaveProduct()) return;
    setProductPane(false);
    window.NoblePackaging.clearProduct();
  }
  function showProductPackaging() {
    if (!packagingPane.hidden) return;
    setProductPane(true);
    window.NoblePackaging.openProduct(active, detailProducts[detailIndex]);
  }
  detailsButton.addEventListener("click", showProductDetails);
  packagingButton.addEventListener("click", showProductPackaging);
  mobilePaneButton.addEventListener("click", () => {
    if (packagingPane.hidden) showProductPackaging();
    else showProductDetails();
  });
  clientRangeOptions.addEventListener("click", (event) => {
    if (event.target.closest("a")) clientRangePicker.close();
  });
  document.addEventListener("click", (event) => {
    if (mobileAccount.open && !mobileAccount.contains(event.target)) mobileAccount.open = false;
  });
  mobileAccount.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !mobileAccount.open) return;
    mobileAccount.open = false;
    mobileAccount.querySelector("summary").focus();
  });
  document.querySelector(".skip").addEventListener("click", (event) => {
    event.preventDefault();
    id("main").focus();
  });
  function setClientMenuOpen(open) {
    clientMenuToggle.setAttribute("aria-expanded", String(open));
    if (open) {
      mobileAccount.open = false;
      clientMenuSearch.value = "";
      showClientMenuOptions(pickerMenu);
      focusClientMenuRow(pickerMenu.options);
    }
  }
  function closeClientMenu() {
    if (clientMenu.open) clientMenu.close();
    else if (nativeClientPopover && clientMenu.matches(":popover-open")) clientMenu.hidePopover();
  }
  function positionClientMenu() {
    const bounds = clientMenuToggle.getBoundingClientRect();
    const top = Math.max(12, Math.min(bounds.bottom + 6, window.innerHeight - 240));
    clientMenu.style.setProperty("--menu-top", `${top}px`);
    clientMenu.style.setProperty("--menu-left", `${bounds.right - 380}px`);
  }
  if (nativeClientPopover) {
    clientMenu.addEventListener("beforetoggle", (event) => {
      if (event.newState === "open") positionClientMenu();
    });
    clientMenu.addEventListener("toggle", (event) => setClientMenuOpen(event.newState === "open"));
  } else {
    clientMenuToggle.addEventListener("click", () => {
      positionClientMenu();
      clientMenu.showModal();
      setClientMenuOpen(true);
    });
    clientMenu.addEventListener("close", () => setClientMenuOpen(false));
    clientMenu.addEventListener("click", (event) => {
      const bounds = clientMenu.getBoundingClientRect();
      if (event.target === clientMenu && (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom)) clientMenu.close();
    });
  }
  clientMenuSearch.addEventListener("input", filterClientMenu);
  clientSearch.addEventListener("input", filterClientDirectory);
  for (const [container, menu] of [[clientMenu, pickerMenu], [clientSidebar, sidebarMenu]]) {
    menu.back.addEventListener("click", () => showClientMenuOptions(menu, true));
    container.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || menu.catalogues.hidden) return;
      event.preventDefault();
      showClientMenuOptions(menu, true);
    });
  }
  sidebarMenu.catalogues.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (link && link.hash === location.hash) showClientMenuOptions(sidebarMenu, true);
  });
  clientMenu.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeClientMenu();
  });
  window.addEventListener("hashchange", onRangeHash);
  window.addEventListener("pagehide", () => {
    if (currentSection) sectionScroll.set(currentSection, window.scrollY);
    saveSettings();
  });
  id("close").addEventListener("click", closeProduct);
  function setSkuReviewOpen(open) {
    skuReviewToggle.setAttribute("aria-expanded", String(open));
    skuNote.setAttribute("aria-hidden", String(!open));
  }
  skuReviewToggle.addEventListener("click", () => {
    setSkuReviewOpen(skuReviewToggle.getAttribute("aria-expanded") === "false");
  });
  skuReviewToggle.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !skuReview.contains(event.relatedTarget)) setSkuReviewOpen(false);
  });
  dialog.addEventListener("click", (event) => {
    if (!skuReview.contains(event.target) && skuReviewToggle.getAttribute("aria-expanded") === "true") {
      setSkuReviewOpen(false);
    }
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (skuReviewToggle.getAttribute("aria-expanded") === "true") {
      setSkuReviewOpen(false);
      skuReviewToggle.focus({ preventScroll: true });
      return;
    }
    closeProduct();
  });
  copySku.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(detailProducts[detailIndex].customerSku);
      if (dialog.open) showFeedback("Customer SKU copied", "success");
    } catch {
      if (dialog.open) showFeedback("Couldn’t copy the SKU. Select the code to copy it manually.", "error");
    }
  });
  id("previous-photo").addEventListener("click", () => movePhoto(-1));
  id("next-photo").addEventListener("click", () => movePhoto(1));
  id("viewer-previous-photo").addEventListener("click", () => movePhoto(-1));
  id("viewer-next-photo").addEventListener("click", () => movePhoto(1));
  previousItem.addEventListener("click", () => moveItem(-1));
  nextItem.addEventListener("click", () => moveItem(1));
  bindPhotoSwipe(photoStage, moveItem);
  bindPhotoSwipe(viewerStage, movePhoto);
  photoTrigger.addEventListener("click", () => {
    photoViewer.showModal();
    renderPhoto();
  });
  id("close-product-photos").addEventListener("click", () => photoViewer.close());
  photoViewer.addEventListener("close", () => {
    photoDrag = null;
    viewerStage.classList.remove("is-dragging");
    if (!dialog.open) return;
    renderPhoto();
    if (mobileDetail.matches) photoTrigger.focus({ preventScroll: true });
  });
  photoViewer.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    movePhoto(event.key === "ArrowLeft" ? -1 : 1);
  });
  dialog.addEventListener("close", () => {
    itemAnimation?.cancel();
    photoDrag = null;
    photoStage.classList.remove("is-dragging");
    dialog.removeAttribute("data-closing");
    clearTimeout(feedbackTimer);
    delete feedback.dataset.visible;
    feedback.textContent = "";
    window.NoblePackaging.clearProduct();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.target.closest("input, select, textarea") || window.NoblePackaging.isEditingAssignments()) return;
    event.preventDefault();
    const offset = event.key === "ArrowLeft" ? -1 : 1;
    if (photoControls.contains(event.target)) movePhoto(offset);
    else moveItem(offset);
  });

  const retry = id("retry-catalogue");
  const overviewRetry = id("retry-overview");
  const reconnect = id("refresh-catalogue-session");
  async function loadCatalogue(restoreFocus = false) {
    if (loading) return;
    loading = true;
    id("product-results").setAttribute("aria-busy", "true");
    id("catalogue-loading").hidden = false;
    id("error").hidden = true;
    overviewRetry.hidden = true;
    id("client-overview-loading").hidden = false;
    overviewCount.textContent = "";
    id("range-title").textContent = "Loading catalogue";
    id("results").textContent = "Loading products…";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let needsSession = false;
    try {
      const response = await fetch("catalogues.json", { cache: "no-cache", signal: controller.signal });
      needsSession = response.status === 401;
      if (!response.ok) throw new Error("Catalogue data unavailable");
      const { date, ranges: clients, clientLogos = {} } = await response.json();
      if (!Array.isArray(clients)) throw new Error("Catalogue response is invalid");
      const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
      productionDay = day.format(new Date(date));
      const priority = (range) => rangePriority.get(range.id) ?? rangePriority.size;
      ranges = clients.sort((a, b) => priority(a) - priority(b));
      const logos = new Map(Object.entries(clientLogos));
      const companies = new Map();
      for (const range of ranges) {
        if (!companies.has(range.client)) companies.set(range.client, []);
        companies.get(range.client).push(range);
      }
      renderRangeOptions(companies, logos);
      renderClientOverview(companies, logos);
      onRangeHash();
      if (active) {
        id("catalogue-controls").hidden = false;
        search.disabled = false;
        productSection.disabled = false;
        clientMenuToggle.disabled = false;
        if (restoreFocus) (catalogueContent.hidden ? overviewTitle : search).focus();
      } else {
        id("range-title").textContent = "Client catalogues";
        id("results").textContent = "No client catalogues available";
      }
    } catch {
      id("range-title").textContent = "Catalogue unavailable";
      id("results").textContent = "";
      id("error").hidden = false;
      const message = needsSession ? "Your session expired. Reconnect to load the catalogue." :
        navigator.onLine === false ? "You’re offline. Reconnect to the internet and try again." :
        "The catalogue couldn’t load. Try again in a moment.";
      id("catalogue-error-message").textContent = message;
      overviewCount.textContent = message;
      reconnect.hidden = !needsSession;
      retry.hidden = needsSession;
      overviewRetry.hidden = false;
      overviewRetry.textContent = needsSession ? "Reconnect session" : "Retry";
      if (restoreFocus) (catalogueContent.hidden ? overviewRetry : needsSession ? reconnect : retry).focus();
    } finally {
      clearTimeout(timer);
      loading = false;
      id("client-overview-loading").hidden = true;
      id("catalogue-loading").hidden = true;
      id("product-results").setAttribute("aria-busy", "false");
    }
  }

  retry.addEventListener("click", () => loadCatalogue(true));
  overviewRetry.addEventListener("click", () => {
    if (!reconnect.hidden) location.reload();
    else loadCatalogue(true);
  });
  reconnect.addEventListener("click", () => location.reload());
  onRangeHash();
  loadCatalogue();

  const signOut = document.querySelector('.profile-actions form[action="/sign-out"]');
  if (signOut) {
    const submit = signOut.querySelector('button[type="submit"]');
    signOut.addEventListener("submit", (event) => {
      if (submit.disabled) {
        event.preventDefault();
        return;
      }
      submit.disabled = true;
      submit.textContent = "Signing out…";
    });
    window.addEventListener("pageshow", () => {
      submit.disabled = false;
      submit.textContent = "Sign out";
    });
  }
})();
