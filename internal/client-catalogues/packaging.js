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
  const productDialog = id("product-packaging");
  const productList = id("product-packaging-list");
  const productStatus = id("packaging-product-status");
  const manage = id("packaging-manage");
  const assignmentForm = id("packaging-assignment-form");
  const assignmentSearch = id("assignment-search");
  const editor = id("packaging-editor");
  const confirmation = id("packaging-delete");
  const itemForm = id("packaging-item-form");
  let inventory;
  let guideRequest;
  let currentProduct;
  let editingItem;
  let deletingItem;

  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  async function api(params, mutation) {
    const url = new URL(endpoint, location.origin);
    url.search = new URLSearchParams(params);
    const result = await fetch(url, mutation ? {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Noble-Form-Token": document.querySelector(".profile-actions [name=form_token]")?.value || ""
      },
      body: JSON.stringify(mutation)
    } : { cache: "no-store" });
    const data = await result.json().catch(() => null);
    if (!result.ok || !data) {
      throw new Error(data?.error || (result.status === 401 ? "Sign in again to continue." : "Packaging is unavailable. Please try again."));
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

  function itemCard(item, editable = false) {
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
    const details = [["Packaging SKU", item.sku], ["Internal raw material", item.raw_name], ["Dimensions", item.dimensions]];
    if (item.used_by) details.push(["Used by", item.used_by]);
    if (item.status) details.push(["Status", item.status]);
    if (item.supplier) details.push(["Supplier", item.supplier]);
    for (const [label, value] of details) {
      const row = node("div");
      row.append(node("dt", label), node("dd", value || "Not provided"));
      specs.append(row);
    }
    description.append(specs);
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

  function renderGuide(message = "") {
    if (!inventory) return;
    const { items, canManage } = inventory;
    const brands = [...new Set(items.map((item) => item.brand))];
    options(brandFilter, brands);
    id("packaging-brand-options").replaceChildren(...brands.map((brand) => new Option(brand, brand)));
    const visible = items.filter((item) => matches(item, search.value) &&
      (!brandFilter.value || item.brand === brandFilter.value) &&
      (!typeFilter.value || item.kind === typeFilter.value) &&
      (!reviewFilter.value || item.review.length));
    guideList.replaceChildren(...visible.map((item) => itemCard(item, canManage)));
    id("packaging-add").hidden = !canManage;
    const count = visible.length ? `${visible.length} of ${items.length} packaging items` :
      items.length ? "No packaging matches these filters." : "No packaging has been recorded.";
    guideStatus.textContent = message ? `${message} ${count}` : count;
  }

  async function getInventory(refresh = false) {
    if (inventory && !refresh) return inventory;
    if (!guideRequest) {
      guideRequest = api().then((data) => { inventory = data; return data; }).finally(() => { guideRequest = null; });
    }
    return guideRequest;
  }

  async function openGuide() {
    id("packaging-retry").hidden = true;
    guideStatus.textContent = "Loading packaging…";
    guideList.setAttribute("aria-busy", "true");
    try {
      await getInventory(true);
      renderGuide();
    } catch (error) {
      guideStatus.textContent = error.message;
      id("packaging-retry").hidden = false;
    } finally {
      guideList.removeAttribute("aria-busy");
    }
  }

  async function openSuppliers() {
    const status = id("packaging-suppliers-status");
    const list = id("packaging-suppliers-list");
    const retry = id("packaging-suppliers-retry");
    list.replaceChildren();
    retry.hidden = true;
    if (guest) {
      status.textContent = "The supplier directory is available in Admin Mode.";
      return;
    }
    status.textContent = "Loading suppliers…";
    try {
      const { items } = await getInventory(true);
      const suppliers = new Map();
      for (const item of items) {
        if (!item.supplier) continue;
        if (!suppliers.has(item.supplier)) suppliers.set(item.supplier, []);
        suppliers.get(item.supplier).push(item);
      }
      for (const [name, entries] of [...suppliers].sort(([a], [b]) => a.localeCompare(b))) {
        const card = node("li", "", "packaging-card-body packaging-supplier");
        card.append(node("h2", name), node("p", `${entries.length} packaging items`, "packaging-context"),
          node("p", [...new Set(entries.map((item) => item.kind))].sort().join(" · "), "packaging-context"));
        list.append(card);
      }
      status.textContent = suppliers.size ? `${suppliers.size} suppliers` : "No suppliers have been recorded.";
    } catch (error) {
      status.textContent = error.message;
      retry.hidden = false;
    }
  }

  function showProductItems(product) {
    assignmentForm.hidden = true;
    productList.hidden = false;
    productList.replaceChildren(...product.items.map((item) => itemCard(item)));
    productStatus.textContent = product.items.length ? `${product.items.length} assigned packaging items` : "No packaging has been assigned to this product.";
    manage.hidden = !product.canManage;
  }

  async function readProduct(product) {
    productStatus.textContent = "Loading assigned packaging…";
    id("packaging-product-retry").hidden = true;
    try {
      const result = await api(product.params);
      if (product !== currentProduct || !productDialog.open) return;
      Object.assign(product, result);
      showProductItems(product);
      return true;
    } catch (error) {
      if (product !== currentProduct || !productDialog.open) return;
      productStatus.textContent = error.message;
      id("packaging-product-retry").hidden = false;
    }
  }

  function openProduct(range, product) {
    currentProduct = { params: {
      range: range.id,
      product: JSON.stringify([product.internalSku || "", product.customerSku || "", product.name])
    } };
    id("packaging-product-context").textContent =
      `${range.client} · ${range.label} · ${product.name} · Internal SKU: ${product.internalSku || "Not provided"} · Customer SKU: ${product.customerSku || "Not provided"}`;
    assignmentForm.hidden = true;
    productList.hidden = false;
    productList.replaceChildren();
    manage.hidden = true;
    productDialog.showModal();
    readProduct(currentProduct);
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
      if (product !== currentProduct || !productDialog.open) return;
      product.selected = new Set(product.items.map((item) => item.id));
      assignmentForm.reset();
      manage.hidden = true;
      productList.hidden = true;
      assignmentForm.hidden = false;
      productStatus.textContent = "";
      renderAssignmentOptions();
      assignmentSearch.focus();
    } catch (error) {
      if (product === currentProduct && productDialog.open) productStatus.textContent = error.message;
    } finally {
      manage.disabled = false;
    }
  }

  function pending(form, value) {
    const dialog = form.closest("dialog");
    if (value) dialog.setAttribute("aria-busy", "true");
    else dialog.removeAttribute("aria-busy");
    for (const control of dialog.querySelectorAll("button, input, select")) control.disabled = value;
  }

  assignmentForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (productDialog.hasAttribute("aria-busy")) return;
    const product = currentProduct;
    pending(assignmentForm, true);
    productStatus.textContent = "Saving assignments…";
    try {
      await api(undefined, { action: "assign", ...product.params, expected: product.items.map((item) => item.id),
        selected: [...product.selected], confirmed: id("assignment-verified").checked });
      if (await readProduct(product)) productStatus.textContent = "Packaging assignments saved.";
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
    editor.showModal();
  }

  function upload(file) {
    if (file.size > 262144) throw new Error("Choose an image up to 256 KB.");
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
      confirmation.close();
      renderGuide("Packaging deleted.");
      id("packaging-add").focus();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      pending(id("packaging-delete-form"), false);
    }
  });

  for (const dialog of [productDialog, editor, confirmation]) {
    dialog.addEventListener("cancel", (event) => {
      if (dialog.hasAttribute("aria-busy")) event.preventDefault();
    });
  }
  options(typeFilter, kinds);
  options(itemForm.elements.kind, kinds);
  search.addEventListener("input", () => renderGuide());
  for (const filter of [brandFilter, typeFilter, reviewFilter]) filter.addEventListener("change", () => renderGuide());
  id("packaging-retry").addEventListener("click", openGuide);
  id("packaging-suppliers-retry").addEventListener("click", openSuppliers);
  id("packaging-product-retry").addEventListener("click", () => readProduct(currentProduct));
  id("packaging-add").addEventListener("click", () => openEditor());
  id("packaging-edit-cancel").addEventListener("click", () => editor.close());
  id("packaging-delete-cancel").addEventListener("click", () => confirmation.close());
  manage.addEventListener("click", editAssignments);
  id("assignment-cancel").addEventListener("click", () => {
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
  });
  window.NoblePackaging = { openGuide, openProduct, openSuppliers };
})();
