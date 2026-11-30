(() => {
  const id = (name) => document.getElementById(name);
  const kinds = ["Stickers", "Bags", "Boxes", "Pouches", "Sleeves", "Containers", "Molds"];
  const guest = location.pathname.startsWith("/guest/");
  const endpoint = guest ? "/guest/api/packaging" : "/api/packaging";
  const guideList = id("packaging-list");
  const guideStatus = id("packaging-status");
  const search = id("packaging-search");
  const brandFilter = id("packaging-brand");
  const typeFilter = id("packaging-kind");
  const reviewFilter = id("packaging-review");
  const supplierFilter = id("packaging-supplier");
  const productPane = id("product-packaging");
  const productDialog = id("product-detail");
  const productList = id("product-packaging-list");
  const productStatus = id("packaging-product-status");
  const manage = id("packaging-manage");
  const assignmentForm = id("packaging-assignment-form");
  const assignmentSearch = id("assignment-search");
  const assignmentCancel = id("assignment-cancel");
  const assignmentDraft = id("assignment-draft");
  const editor = id("packaging-editor");
  const editorCancel = id("packaging-edit-cancel");
  const editorDraft = id("packaging-editor-draft");
  const confirmation = id("packaging-delete");
  const itemForm = id("packaging-item-form");
  let inventory;
  let guideRequest;
  let inventoryAt = 0;
  let optionSource;
  let queryTimer;
  let guideOffset = 0;
  let filteredGuide = [];
  let savedGuide = {};
  const pageSize = 24;
  const settingsKey = `noble-packaging-guide-${guest ? "guest" : "admin"}`;
  const productCache = new Map();
  const productPreloads = new Map();
  let productCacheRevision = 0;
  try { savedGuide = JSON.parse(sessionStorage.getItem(settingsKey)) || {}; } catch {}
  search.value = savedGuide.query || "";
  id("profile-suppliers").hidden = guest;
  id("packaging-supplier-filter").hidden = guest;
  let currentProduct;
  let productRequest;
  let editingItem;
  let deletingItem;
  let editorBaseline;

  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  async function api(params, mutation, signal) {
    const url = new URL(endpoint, location.origin);
    url.search = new URLSearchParams(params);
    let result;
    try {
      result = await fetch(url, mutation ? {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Noble-Form-Token": document.querySelector(".profile-actions [name=form_token]")?.value || ""
        },
        body: JSON.stringify(mutation)
      } : { cache: "no-store", signal });
    } catch {
      if (signal?.aborted) throw signal.reason;
      throw new Error(navigator.onLine === false ? "You’re offline. Reconnect and try again." : "Couldn’t reach the packaging service. Try again.");
    }
    const data = await result.json().catch(() => null);
    if (!result.ok || !data) {
      const error = new Error(data?.error || (result.status === 401 ? "Your session expired. Reconnect to continue." : "Packaging is unavailable. Please try again."));
      error.status = result.status;
      throw error;
    }
    return data;
  }

  function options(select, values) {
    const value = select.value;
    select.replaceChildren(select.options[0], ...values.map((name) => new Option(name, name)));
    select.value = values.includes(value) ? value : "";
  }

  function matches(item, query) {
    return query.toLowerCase().trim().split(/\s+/).every((term) =>
      [item.name, item.brand, item.sku, item.kind, item.raw_name, item.used_by, item.status, item.supplier]
        .some((v) => v?.toLowerCase().includes(term)));
  }

  function action(label, callback, accessibleName) {
    const button = node("button", label, "button");
    button.type = "button";
    if (accessibleName) button.setAttribute("aria-label", accessibleName);
    button.addEventListener("click", callback);
    return button;
  }

  function itemImage(item, alt, width, height) {
    const img = node("img");
    img.alt = alt;
    img.src = `${endpoint}?image=${item.id}&v=${item.version}`;
    img.loading = "lazy";
    img.decoding = "async";
    img.width = width;
    img.height = height;
    return img;
  }

  function itemCard(item, editable = false, compact = false) {
    const card = node("article", "", "packaging-card");
    const art = node("div", "", "packaging-art");
    if (item.image_type) {
      art.append(itemImage(item, `${item.name} packaging`, 140, 112));
    } else {
      art.append(node("span", "No source image", "packaging-context"));
    }
    const description = node("div", "", "packaging-card-body");
    description.append(node("p", `${item.brand} · ${item.kind}`, "packaging-context"), node("h3", item.name));
    const specs = node("dl", "", "packaging-specs");
    const primary = [["Packaging SKU", item.sku], ["Dimensions", item.dimensions]];
    const details = [["Internal raw material", item.raw_name]];
    if (item.used_by) details.push(["Used by", item.used_by]);
    if (item.status) details.push(["Status", item.status]);
    if (item.supplier) details.push(["Supplier", item.supplier]);
    for (const [label, value] of compact ? primary : [...primary, ...details]) {
      const row = node("div");
      row.append(node("dt", label), node("dd", value || "Not provided"));
      specs.append(row);
    }
    description.append(specs);
    if (compact) {
      const extra = node("details", "", "packaging-card-extra");
      extra.append(node("summary", "Specifications"));
      const secondary = node("dl", "", "packaging-specs");
      for (const [label, value] of details) {
        const row = node("div");
        row.append(node("dt", label), node("dd", value || "Not provided"));
        secondary.append(row);
      }
      extra.append(secondary);
      description.append(extra);
    }
    if (item.review.length) description.append(node("p", item.review.join(" · "), "packaging-review"));
    if (editable) {
      const controls = node("div", "", "packaging-card-actions");
      controls.append(action("Edit", () => openEditor(item), `Edit ${item.name}`),
        action("Delete", () => openDelete(item), `Delete ${item.name}`));
      description.append(controls);
    }
    card.append(art, description);
    return card;
  }

  function guideSettings() {
    savedGuide = { query: search.value, brand: brandFilter.value, kind: typeFilter.value,
      review: reviewFilter.value, supplier: supplierFilter.value, limit: guideOffset };
    try { sessionStorage.setItem(settingsKey, JSON.stringify(savedGuide)); } catch {}
  }

  function appendGuidePage(limit = pageSize) {
    guideList.append(...filteredGuide.slice(guideOffset, limit).map((item) => itemCard(item, inventory.canManage, true)));
    guideOffset = Math.min(limit, filteredGuide.length);
    id("packaging-more").hidden = guideOffset >= filteredGuide.length;
    guideSettings();
  }

  function renderGuide(message = "") {
    if (!inventory) return;
    const { items, canManage } = inventory;
    if (optionSource !== items) {
      const brands = [...new Set(items.map((item) => item.brand))];
      const suppliers = [...new Set(items.map((item) => item.supplier).filter(Boolean))].sort();
      options(brandFilter, brands);
      options(supplierFilter, suppliers);
      if (brands.includes(savedGuide.brand)) brandFilter.value = savedGuide.brand;
      if (suppliers.includes(savedGuide.supplier)) supplierFilter.value = savedGuide.supplier;
      id("packaging-brand-options").replaceChildren(...brands.map((brand) => new Option(brand, brand)));
      optionSource = items;
    }
    filteredGuide = items.filter((item) => matches(item, search.value) &&
      (!brandFilter.value || item.brand === brandFilter.value) &&
      (!typeFilter.value || item.kind === typeFilter.value) &&
      (!reviewFilter.value || item.review.length) &&
      (!supplierFilter.value || item.supplier === supplierFilter.value));
    const limit = Math.max(pageSize, savedGuide.limit || 0);
    guideOffset = 0;
    guideList.replaceChildren();
    appendGuidePage(limit);
    id("packaging-add").hidden = !canManage;
    id("packaging-reset").hidden = !(search.value || brandFilter.value || typeFilter.value || reviewFilter.value || supplierFilter.value);
    const count = filteredGuide.length ? `${filteredGuide.length} of ${items.length} packaging items` :
      items.length ? "No packaging matches these filters." : "No packaging has been recorded.";
    guideStatus.textContent = message ? `${message} ${count}` : count;
  }

  async function getInventory(refresh = false) {
    if (inventory && !refresh && Date.now() - inventoryAt < 45000) return inventory;
    if (!guideRequest) {
      guideRequest = api().then((data) => {
        inventory = data;
        inventoryAt = Date.now();
        return data;
      }).finally(() => { guideRequest = null; });
    }
    return guideRequest;
  }

  function showRetry(control, error) {
    control.hidden = false;
    control.dataset.session = String(error.status === 401);
    control.textContent = error.status === 401 ? "Reconnect session" : "Retry";
  }

  async function openGuide(refresh = false) {
    const retry = id("packaging-retry");
    retry.hidden = true;
    if (!inventory) {
      guideStatus.textContent = "Loading the Packaging Guide…";
      guideList.replaceChildren(...Array.from({ length: 4 }, () => node("span", "", "packaging-skeleton")));
    }
    guideList.setAttribute("aria-busy", "true");
    try {
      const displayedInventory = inventory && !refresh ? inventory : null;
      if (displayedInventory) renderGuide();
      await getInventory(refresh);
      if (inventory !== displayedInventory) renderGuide();
    } catch (error) {
      guideStatus.textContent = error.message;
      if (!inventory) guideList.replaceChildren();
      showRetry(retry, error);
    } finally {
      guideList.removeAttribute("aria-busy");
    }
  }

  async function openSuppliers(refresh = false) {
    const status = id("packaging-suppliers-status");
    const list = id("packaging-suppliers-list");
    const retry = id("packaging-suppliers-retry");
    list.replaceChildren();
    retry.hidden = true;
    if (guest) {
      status.textContent = "The supplier directory is available in Admin Mode.";
      return;
    }
    status.textContent = "Loading the supplier directory…";
    try {
      const { items } = await getInventory(refresh);
      const suppliers = new Map();
      for (const item of items) {
        if (!item.supplier) continue;
        if (!suppliers.has(item.supplier)) suppliers.set(item.supplier, []);
        suppliers.get(item.supplier).push(item);
      }
      for (const [name, entries] of [...suppliers].sort(([a], [b]) => a.localeCompare(b))) {
        const card = node("li", "", "packaging-card-body packaging-supplier");
        const link = node("a", "View packaging", "packaging-guide-link");
        link.href = "#packaging";
        link.setAttribute("aria-label", `View packaging from ${name}`);
        link.addEventListener("click", () => {
          search.value = brandFilter.value = typeFilter.value = reviewFilter.value = "";
          options(supplierFilter, [...suppliers.keys()].sort());
          supplierFilter.value = name;
          guideOffset = 0;
          guideSettings();
        });
        card.append(node("h2", name), node("p", `${entries.length} packaging items`, "packaging-context"),
          node("p", [...new Set(entries.map((item) => item.kind))].sort().join(" · "), "packaging-context"), link);
        list.append(card);
      }
      status.textContent = suppliers.size ? `${suppliers.size} suppliers` : "No suppliers have been recorded.";
    } catch (error) {
      status.textContent = error.message;
      showRetry(retry, error);
    }
  }

  function showProductItems(product) {
    assignmentForm.hidden = true;
    updateDraft(assignmentDraft, assignmentCancel, false);
    productList.hidden = false;
    productList.replaceChildren(...product.items.map((item) => itemCard(item)));
    productStatus.textContent = product.items.length ? `${product.items.length} assigned packaging items` : "No packaging has been assigned to this product.";
    manage.hidden = !product.canManage;
  }

  function productIsOpen() {
    return productDialog.open && !productPane.hidden;
  }

  function productParams(range, product) {
    return { range: range.id, product: JSON.stringify([product.internalSku || "", product.customerSku || "", product.name]) };
  }

  async function productItems(params, signal) {
    const key = JSON.stringify(params);
    const cached = productCache.get(key);
    if (cached && Date.now() - cached.at < 45000) return cached.data;
    if (productPreloads.has(key)) return productPreloads.get(key);
    const revision = productCacheRevision;
    const data = await api(params, undefined, signal);
    if (revision === productCacheRevision) productCache.set(key, { data, at: Date.now() });
    return data;
  }

  async function preloadProfile(range, product) {
    if (!product) return getInventory();
    const params = productParams(range, product);
    const key = JSON.stringify(params);
    if (productPreloads.has(key)) return productPreloads.get(key);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const request = productItems(params, controller.signal).finally(() => {
      clearTimeout(timeout);
      if (productPreloads.get(key) === request) productPreloads.delete(key);
    });
    productPreloads.set(key, request);
    return request;
  }

  function invalidateProductItems(params) {
    productCacheRevision++;
    if (params) {
      const key = JSON.stringify(params);
      productCache.delete(key);
      productPreloads.delete(key);
    } else {
      productCache.clear();
      productPreloads.clear();
    }
  }

  async function readProduct(product) {
    productRequest?.abort();
    const controller = new AbortController();
    productRequest = controller;
    productStatus.textContent = "Loading product packaging…";
    id("packaging-product-retry").hidden = true;
    try {
      const result = await productItems(product.params, controller.signal);
      if (product !== currentProduct || !productIsOpen()) return;
      Object.assign(product, result);
      showProductItems(product);
      return true;
    } catch (error) {
      if (controller.signal.aborted || product !== currentProduct || !productIsOpen()) return;
      productStatus.textContent = error.message;
      showRetry(id("packaging-product-retry"), error);
    } finally {
      if (productRequest === controller) productRequest = null;
    }
  }

  function openProduct(range, product) {
    currentProduct = { params: productParams(range, product) };
    id("packaging-product-context").textContent =
      `Internal SKU ${product.internalSku || "not provided"} · Customer SKU ${product.customerSku || "not provided"}`;
    assignmentForm.hidden = true;
    productList.hidden = false;
    productList.replaceChildren();
    manage.hidden = true;
    productPane.scrollTop = 0;
    readProduct(currentProduct);
  }

  function isEditingAssignments() {
    return productIsOpen() && !assignmentForm.hidden;
  }

  function assignmentDirty() {
    if (!isEditingAssignments()) return false;
    const { items, selected } = currentProduct;
    return items.length !== selected.size || items.some((item) => !selected.has(item.id));
  }

  function editorValues() {
    return JSON.stringify(Array.from(new FormData(itemForm), ([key, value]) =>
      [key, typeof value === "string" ? value : value.size ? [value.name, value.size, value.lastModified] : ""]));
  }

  function editorDirty() {
    return editor.open && editorValues() !== editorBaseline;
  }

  function protectPage(event) {
    event.preventDefault();
    event.returnValue = "";
  }

  function updateDraft(status, cancel, dirty, confirm = false) {
    status.hidden = !dirty;
    status.textContent = dirty ? confirm ? "Discard the unsaved changes?" : "Unsaved changes" : "";
    cancel.textContent = confirm ? "Discard changes" : "Cancel";
    cancel.dataset.discard = String(confirm);
    if (assignmentDirty() || editorDirty()) window.addEventListener("beforeunload", protectPage);
    else window.removeEventListener("beforeunload", protectPage);
    if (confirm) {
      cancel.focus({ preventScroll: true });
      cancel.scrollIntoView({ block: "nearest" });
    }
  }

  function canLeaveProduct() {
    if (productDialog.hasAttribute("aria-busy")) return false;
    if (!assignmentDirty()) return true;
    updateDraft(assignmentDraft, assignmentCancel, true, true);
    return false;
  }

  function clearProduct() {
    productRequest?.abort();
    currentProduct = null;
    assignmentForm.hidden = true;
    updateDraft(assignmentDraft, assignmentCancel, false);
  }

  function renderAssignmentOptions() {
    const { selected } = currentProduct;
    const result = inventory.items.filter((item) => matches(item, assignmentSearch.value));
    const choices = result.map((item) => {
      const label = node("label", "", "packaging-check assignment-choice");
      const input = node("input");
      input.type = "checkbox";
      input.value = item.id;
      input.checked = selected.has(item.id);
      const art = node("span", "", "assignment-art");
      if (item.image_type) art.append(itemImage(item, "", 42, 42));
      const copy = node("span");
      copy.append(node("strong", item.name), node("small", `${item.brand} · ${item.sku || "No SKU"}`));
      if (item.dimensions) copy.append(node("small", item.dimensions));
      if (item.status === "Discontinued") copy.append(node("small", item.status, "packaging-review"));
      if (item.review.length) copy.append(node("small", item.review.join(" · "), "packaging-review"));
      label.append(input, art, copy);
      return label;
    });
    id("assignment-count").textContent = `${selected.size} selected`;
    if (!choices.length) choices.push(node("p", "No packaging matches this search."));
    id("assignment-options").replaceChildren(...choices);
  }

  async function editAssignments() {
    const product = currentProduct;
    manage.disabled = true;
    try {
      await getInventory();
      if (product !== currentProduct || !productIsOpen()) return;
      product.selected = new Set(product.items.map((item) => item.id));
      assignmentForm.reset();
      manage.hidden = true;
      productList.hidden = true;
      assignmentForm.hidden = false;
      updateDraft(assignmentDraft, assignmentCancel, false);
      productStatus.textContent = "";
      renderAssignmentOptions();
      assignmentSearch.focus();
    } catch (error) {
      if (product === currentProduct && productIsOpen()) productStatus.textContent = error.message;
    } finally {
      manage.disabled = false;
    }
  }

  const disabledControls = new WeakMap();
  function pending(form, value) {
    const dialog = form.closest("dialog");
    if (value) {
      dialog.setAttribute("aria-busy", "true");
      const controls = Array.from(dialog.querySelectorAll("button, input, select"), (control) => [control, control.disabled]);
      disabledControls.set(form, controls);
      for (const [control] of controls) control.disabled = true;
    } else {
      dialog.removeAttribute("aria-busy");
      for (const [control, disabled] of disabledControls.get(form) || []) control.disabled = disabled;
      disabledControls.delete(form);
    }
  }

  assignmentForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (productDialog.hasAttribute("aria-busy")) return;
    const product = currentProduct;
    const confirmed = id("assignment-verified").checked;
    pending(assignmentForm, true);
    productStatus.textContent = "Saving assignments…";
    try {
      await api(undefined, { action: "assign", ...product.params, expected: product.items.map((item) => item.id),
        selected: [...product.selected], confirmed });
      invalidateProductItems(product.params);
      product.items = inventory.items.filter((item) => product.selected.has(item.id)).sort((a, b) => a.name.localeCompare(b.name));
      showProductItems(product);
      productStatus.textContent = "Packaging assignments saved.";
    } catch (error) {
      productStatus.textContent = error.message;
    } finally {
      pending(assignmentForm, false);
      if (!manage.hidden) manage.focus();
    }
  });

  function openEditor(item) {
    editingItem = item;
    itemForm.reset();
    id("packaging-editor-title").textContent = item ? "Edit packaging" : "Add packaging";
    id("packaging-editor-status").textContent = "";
    id("packaging-remove-image").hidden = !item?.image_type;
    for (const key of ["brand", "kind", "name", "raw_name", "sku", "dimensions", "used_by", "status", "supplier"]) {
      itemForm.elements[key].value = item?.[key] || "";
    }
    itemForm.elements.dimensions_unverified.checked = Boolean(item?.dimensions_unverified);
    editorBaseline = editorValues();
    editor.showModal();
    updateDraft(editorDraft, editorCancel, false);
  }

  function upload(file) {
    if (file.size > 262144 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      throw new Error("Choose a PNG, JPEG or WebP image up to 256 KB.");
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ type: file.type, data: reader.result.split(",")[1] });
      reader.onerror = () => reject(new Error("The image could not be read. Choose the file again."));
      reader.readAsDataURL(file);
    });
  }

  itemForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (editor.hasAttribute("aria-busy")) return;
    const entry = editingItem;
    const data = new FormData(itemForm);
    const payload = Object.fromEntries(data);
    const file = payload.image;
    delete payload.image;
    delete payload.remove_image;
    payload.dimensions_unverified = data.has("dimensions_unverified");
    const status = id("packaging-editor-status");
    pending(itemForm, true);
    status.textContent = "Saving packaging…";
    try {
      if (file?.size) payload.image = await upload(file);
      else if (data.has("remove_image")) payload.image = null;
      const { item } = await api(undefined, { ...payload, action: entry ? "edit" : "add", id: entry?.id, version: entry?.version });
      inventory.items = [...inventory.items.filter((row) => row.id !== item.id), item]
        .sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name));
      invalidateProductItems();
      editor.close();
      renderGuide("Packaging saved.");
      id("packaging-add").focus();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      pending(itemForm, false);
    }
  });

  function openDelete(item) {
    deletingItem = item;
    id("packaging-delete-copy").textContent = `${item.name} (${item.sku || "No SKU"}) will be removed from the guide. Items still assigned to products cannot be deleted.`;
    id("packaging-delete-status").textContent = "";
    confirmation.showModal();
  }

  id("packaging-delete-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (confirmation.hasAttribute("aria-busy")) return;
    const { id: itemId, version } = deletingItem;
    pending(event.currentTarget, true);
    const status = id("packaging-delete-status");
    status.textContent = "Deleting packaging…";
    try {
      await api(undefined, { action: "delete", id: itemId, version });
      inventory.items = inventory.items.filter((item) => item.id !== itemId);
      invalidateProductItems();
      confirmation.close();
      renderGuide("Packaging deleted.");
      id("packaging-add").focus();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      pending(id("packaging-delete-form"), false);
    }
  });

  function closeEditor(discard = false) {
    if (editor.hasAttribute("aria-busy")) return;
    if (editorDirty() && !discard) {
      updateDraft(editorDraft, editorCancel, true, true);
      return;
    }
    editor.close();
  }
  editor.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeEditor();
  });
  editor.addEventListener("close", () => updateDraft(editorDraft, editorCancel, false));
  confirmation.addEventListener("cancel", (event) => {
    if (confirmation.hasAttribute("aria-busy")) event.preventDefault();
  });
  itemForm.addEventListener("input", () => updateDraft(editorDraft, editorCancel, editorDirty()));
  itemForm.elements.image.addEventListener("change", () => updateDraft(editorDraft, editorCancel, editorDirty()));
  options(typeFilter, kinds);
  options(itemForm.elements.kind, kinds);
  if (kinds.includes(savedGuide.kind)) typeFilter.value = savedGuide.kind;
  if (savedGuide.review === "review") reviewFilter.value = "review";
  function applyGuideFilters() {
    guideOffset = 0;
    guideSettings();
    renderGuide();
  }
  search.addEventListener("input", () => {
    clearTimeout(queryTimer);
    queryTimer = setTimeout(applyGuideFilters, 120);
  });
  for (const filter of [brandFilter, typeFilter, reviewFilter, supplierFilter]) filter.addEventListener("change", applyGuideFilters);
  id("packaging-more").addEventListener("click", () => {
    const firstNew = guideOffset;
    appendGuidePage(guideOffset + pageSize);
    const card = guideList.children[firstNew];
    if (!card) return;
    card.tabIndex = -1;
    card.focus();
  });
  id("packaging-reset").addEventListener("click", () => {
    search.value = brandFilter.value = typeFilter.value = reviewFilter.value = supplierFilter.value = "";
    applyGuideFilters();
    search.focus();
  });
  for (const [control, again] of [
    [id("packaging-retry"), () => openGuide(true)], [id("packaging-suppliers-retry"), () => openSuppliers(true)],
    [id("packaging-product-retry"), () => readProduct(currentProduct)]
  ]) control.addEventListener("click", () => {
    if (control.dataset.session === "true") location.reload();
    else again();
  });
  id("packaging-add").addEventListener("click", () => openEditor());
  id("packaging-editor-close").addEventListener("click", () => closeEditor());
  editorCancel.addEventListener("click", () => closeEditor(editorCancel.dataset.discard === "true"));
  id("packaging-delete-cancel").addEventListener("click", () => confirmation.close());
  manage.addEventListener("click", editAssignments);
  assignmentCancel.addEventListener("click", () => {
    if (assignmentDirty() && assignmentCancel.dataset.discard !== "true") {
      updateDraft(assignmentDraft, assignmentCancel, true, true);
      return;
    }
    showProductItems(currentProduct);
    manage.focus();
  });
  assignmentSearch.addEventListener("input", renderAssignmentOptions);
  id("assignment-options").addEventListener("change", (event) => {
    const { value, checked } = event.target;
    if (checked) currentProduct.selected.add(value);
    else currentProduct.selected.delete(value);
    id("assignment-count").textContent = `${currentProduct.selected.size} selected`;
    id("assignment-verified").checked = false;
    updateDraft(assignmentDraft, assignmentCancel, assignmentDirty());
  });
  window.NoblePackaging = { openGuide, openProduct, openSuppliers, preloadProfile, canLeaveProduct, clearProduct, isEditingAssignments };
})();
