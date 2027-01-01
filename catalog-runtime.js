import { formatPrice, watchProducts, whatsappUrl } from "./firebase.js";

const catalogMount = document.getElementById("archive-cards-container");
const homeMount = document.querySelector("#curated-chapters .grid");
const sortSelect = document.getElementById("catalog-sort");
const searchInput = document.getElementById("catalog-search");
const copyrightYear = document.getElementById("copyright-year");
if (copyrightYear) copyrightYear.textContent = new Date().getFullYear();
const SAVED_KEY = "kingslay-saved-pieces";
let activeDesigner = "all";
let searchQuery = "";
let latestProducts = [];

function designerKey(value = "") {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const aliases = {
    "rick-owens": "owens",
    "maison-margiela-artisanal": "margiela",
    "maison-margiela": "margiela",
    "comme-des-garcons": "cdg",
    "comme-des-garcons-homme-plus": "cdg",
    "helmut-lang": "lang",
    "raf-simons": "raf",
    "the-row": "row",
    "yohji-yamamoto": "yohji",
    "yohji-yamamoto-pour-homme": "yohji"
  };
  return aliases[slug] || slug || "other";
}

function makeTag(tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  return element;
}

function loadSavedIds() {
  try {
    const stored = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
    return new Set(Array.isArray(stored) ? stored : []);
  } catch {
    return new Set();
  }
}

const savedIds = loadSavedIds();

function applySavedState(button, productId) {
  const saved = savedIds.has(productId);
  button.setAttribute("aria-pressed", saved ? "true" : "false");
  const icon = button.querySelector(".material-symbols-outlined");
  if (icon) icon.style.fontVariationSettings = saved ? "'FILL' 1" : "'FILL' 0";
}

function makeSaveButton(product) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "absolute top-3 right-3 grid h-8 w-8 place-items-center bg-white/90 text-primary hover:bg-white transition-colors";
  button.setAttribute("aria-label", `Save ${product.name}`);
  button.append(makeTag("span", "material-symbols-outlined text-[17px]", "favorite"));
  applySavedState(button, product.id);
  button.addEventListener("click", () => {
    if (savedIds.has(product.id)) savedIds.delete(product.id);
    else savedIds.add(product.id);
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify([...savedIds]));
    } catch {
      // The saved state lasts only for this visit when browser storage is off.
    }
    applySavedState(button, product.id);
  });
  return button;
}

function makeHomeCard(product) {
  const article = document.createElement("article");
  article.className = "firestore-product-card flex flex-col bg-surface-container-low group";
  article.dataset.designer = designerKey(product.designer);
  article.dataset.productId = product.id;

  const imageFrame = document.createElement("div");
  imageFrame.className = "relative aspect-[3/4] bg-surface-container overflow-hidden";
  const image = document.createElement("img");
  image.className = "w-full h-full object-cover transition-transform duration-700 group-hover:scale-105";
  image.src = product.imageUrl;
  image.alt = `${product.designer}: ${product.name}`;
  image.loading = "lazy";
  imageFrame.append(image);

  if (product.lotNumber) {
    const lot = makeTag("span", "absolute top-4 left-4 bg-primary text-on-primary px-space-xs py-0.5 font-label-sm text-[9px] uppercase tracking-widest", `Lot ${product.lotNumber}`);
    imageFrame.append(lot);
  }

  const content = document.createElement("div");
  content.className = "p-space-md flex flex-col flex-grow";
  content.append(makeTag("span", "font-label-sm text-label-sm uppercase tracking-[0.18em] text-secondary", product.designer));
  content.append(makeTag("h3", "font-headline-sm text-headline-sm text-on-surface font-normal leading-tight group-hover:text-secondary transition-colors", product.name));

  if (product.description) {
    const description = makeTag("p", "font-body-sm text-body-sm text-on-surface-variant mt-1 line-clamp-2", product.description);
    content.append(description);
  }

  const priceRow = document.createElement("div");
  priceRow.className = "flex items-baseline justify-between mt-space-sm";
  priceRow.append(makeTag("span", "font-headline-sm text-headline-sm text-on-surface font-semibold", formatPrice(product.price, product.currency)));
  if (Number.isFinite(Number(product.compareAtPrice)) && Number(product.compareAtPrice) > Number(product.price)) {
    priceRow.append(makeTag("span", "font-body-sm text-body-sm text-on-surface-variant line-through", formatPrice(product.compareAtPrice, product.currency)));
  }
  content.append(priceRow);

  const actions = document.createElement("div");
  actions.className = "grid grid-cols-2 gap-2 mt-space-sm";
  const details = document.createElement("a");
  details.className = "bg-surface-container text-on-surface hover:bg-surface-container-high font-label-md text-label-md uppercase tracking-wider py-2.5 transition-colors text-center";
  details.href = `description.html?id=${encodeURIComponent(product.id)}`;
  details.textContent = "Inspect Spec";
  const acquire = document.createElement("a");
  acquire.className = "bg-primary text-on-primary hover:bg-on-surface-variant font-label-md text-label-md uppercase tracking-wider py-2.5 transition-colors text-center flex items-center justify-center";
  acquire.href = whatsappUrl(product);
  acquire.target = "_blank";
  acquire.rel = "noopener noreferrer";
  acquire.textContent = "Acquire via WhatsApp";
  actions.append(details, acquire);
  content.append(actions);
  article.append(imageFrame, content);
  return article;
}

function makeCatalogCard(product) {
  const article = document.createElement("article");
  article.className = "firestore-product-card garment-card group flex flex-col";
  article.dataset.designer = designerKey(product.designer);
  article.dataset.productId = product.id;

  const imageFrame = document.createElement("div");
  imageFrame.className = "relative w-full aspect-[4/5] bg-surface-container-highest overflow-hidden";
  const image = document.createElement("img");
  image.className = "h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]";
  image.src = product.imageUrl;
  image.alt = `${product.designer}: ${product.name}`;
  image.loading = "lazy";
  imageFrame.append(image);

  if (product.lotNumber) {
    imageFrame.append(
      makeTag("span", "absolute top-3 left-3 bg-primary text-on-primary px-2 py-1 font-label-sm text-[9px] uppercase tracking-widest", `Lot ${product.lotNumber}`)
    );
  }
  imageFrame.append(makeSaveButton(product));

  const content = document.createElement("div");
  content.className = "flex flex-1 flex-col gap-1 pt-3";

  const metaRow = document.createElement("div");
  metaRow.className = "flex items-baseline justify-between gap-2 font-label-sm text-label-sm uppercase tracking-[0.14em] text-on-surface-variant";
  metaRow.append(makeTag("span", "truncate", product.designer || "Kingslay Archive"));
  const priceWrap = document.createElement("span");
  priceWrap.className = "flex shrink-0 items-baseline gap-1.5";
  priceWrap.append(makeTag("span", "font-body-sm text-body-sm font-semibold text-on-surface", formatPrice(product.price, product.currency)));
  if (Number.isFinite(Number(product.compareAtPrice)) && Number(product.compareAtPrice) > Number(product.price)) {
    priceWrap.append(makeTag("span", "hidden sm:inline text-[12px] font-body-sm text-on-surface-variant line-through", formatPrice(product.compareAtPrice, product.currency)));
  }
  metaRow.append(priceWrap);
  content.append(metaRow);

  content.append(
    makeTag("h2", "font-body-md text-body-md sm:text-body-lg font-bold uppercase leading-tight tracking-tight text-on-surface transition-colors group-hover:text-secondary", product.name)
  );

  if (product.description) {
    content.append(makeTag("p", "line-clamp-2 font-body-sm text-body-sm text-on-surface-variant", product.description));
  }

  const actions = document.createElement("div");
  actions.className = "mt-auto flex items-center justify-between gap-2 border-t border-outline-variant/50 pt-3";

  const details = document.createElement("a");
  details.className = "inline-flex items-center gap-1 font-label-sm text-label-sm uppercase tracking-[0.16em] text-on-surface transition-colors hover:text-secondary";
  details.href = `description.html?id=${encodeURIComponent(product.id)}`;
  details.append("Shop now");
  details.append(makeTag("span", "material-symbols-outlined text-[16px]", "arrow_forward"));

  const acquire = document.createElement("a");
  acquire.className = "inline-flex items-center gap-1 font-label-sm text-label-sm uppercase tracking-[0.16em] text-on-surface-variant transition-colors hover:text-secondary";
  acquire.href = whatsappUrl(product);
  acquire.target = "_blank";
  acquire.rel = "noopener noreferrer";
  acquire.setAttribute("aria-label", "Acquire via WhatsApp");
  acquire.append(makeTag("span", "material-symbols-outlined text-[16px]", "chat"));
  acquire.append(makeTag("span", "hidden sm:inline", "Acquire"));

  actions.append(details, acquire);
  content.append(actions);
  article.append(imageFrame, content);
  return article;
}

function makeProductCard(product, home = false) {
  return home ? makeHomeCard(product) : makeCatalogCard(product);
}

function priceOf(product) {
  const amount = Number(product.price);
  return Number.isFinite(amount) ? amount : Infinity;
}

function createdAtOf(product) {
  return product.createdAt?.toMillis?.() ?? 0;
}

function discountOf(product) {
  const compare = Number(product.compareAtPrice);
  const price = Number(product.price);
  if (Number.isFinite(compare) && Number.isFinite(price) && price > 0 && compare > price) {
    return (compare - price) / price;
  }
  return -1;
}

function eraYear(product) {
  const years = String(product.era || "").match(/\b(?:19|20)\d{2}\b/g);
  return years ? Number(years[years.length - 1]) : 0;
}

function sortProducts(products) {
  const mode = sortSelect?.value || "curatorial-rarity";
  const list = [...products];
  if (mode === "price-asc") list.sort((left, right) => priceOf(left) - priceOf(right));
  else if (mode === "price-desc") list.sort((left, right) => priceOf(right) - priceOf(left));
  else if (mode === "discount-desc") list.sort((left, right) => discountOf(right) - discountOf(left));
  else if (mode === "recent") list.sort((left, right) => createdAtOf(right) - createdAtOf(left));
  else list.sort((left, right) => eraYear(right) - eraYear(left) || createdAtOf(right) - createdAtOf(left));
  return list;
}

function matchesDesigner(product, key) {
  return key === "all" || designerKey(product.designer) === key;
}

function matchesSearch(product, query) {
  if (!query) return true;
  const haystack = [product.name, product.designer, product.era, product.description]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((term) => haystack.includes(term));
}

function isVisible(product) {
  return matchesDesigner(product, activeDesigner) && matchesSearch(product, searchQuery);
}

function updateCounters(products, visibleCount) {
  const setText = (id, text) => {
    const element = document.getElementById(id);
    if (element) element.textContent = text;
  };

  const lots = products.length;
  const shown = Number.isFinite(visibleCount) ? visibleCount : lots;
  setText("salon-lot-count", `${lots} Lot${lots === 1 ? "" : "s"}`);
  setText("ledger-piece-count", `${shown} PIECE${shown === 1 ? "" : "S"}`);

  const houses = new Set(products.map((product) => designerKey(product.designer))).size;
  setText("salon-house-count", `${houses} Atelier${houses === 1 ? "" : "s"}`);

  // the reduction figure is only claimed when a listing actually has one
  const bestReduction = products.reduce((best, product) => Math.max(best, discountOf(product)), -1);
  setText("ledger-max-reduction", bestReduction > 0 ? `UP TO ${Math.round(bestReduction * 100)}% OFF` : "NONE LISTED");
}

function setEmptyState(mount, message) {
  if (!mount) return;
  let empty = mount.querySelector(".catalog-empty-state");
  if (!message) {
    if (empty) empty.remove();
    return;
  }
  if (!empty) {
    empty = document.createElement("p");
    empty.className = "catalog-empty-state col-span-full py-space-xl text-center font-body-md text-body-md text-on-surface-variant";
    mount.append(empty);
  }
  empty.textContent = message;
}

export function renderProducts(products) {
  latestProducts = products;
  if (activeDesigner !== "all" && !products.some((product) => designerKey(product.designer) === activeDesigner)) {
    activeDesigner = "all";
  }
  const sorted = sortProducts(products);
  const visible = sorted.filter(isVisible);

  if (catalogMount) {
    catalogMount.querySelectorAll(".firestore-product-card").forEach((card) => card.remove());
    sorted.forEach((product) => {
      const card = makeCatalogCard(product);
      card.style.display = isVisible(product) ? "flex" : "none";
      catalogMount.append(card);
    });
    setEmptyState(
      catalogMount,
      products.length === 0
        ? "No lots are published in the archive yet."
        : visible.length === 0
          ? "No pieces match your search or filter."
          : null
    );
  }

  if (homeMount) {
    homeMount.querySelectorAll(".firestore-product-card").forEach((card) => card.remove());
    sorted.slice(0, 6).forEach((product) => homeMount.append(makeHomeCard(product)));
    setEmptyState(homeMount, sorted.length === 0 ? "No lots are published in the archive yet." : null);
  }

  syncDesignerFilters(products);
  updateCounters(products, catalogMount ? visible.length : sorted.length);
}

function applyFilterState(button, active) {
  button.classList.toggle("bg-primary", active);
  button.classList.toggle("text-on-primary", active);
  button.classList.toggle("border-primary", active);
  button.classList.toggle("bg-transparent", !active);
  button.classList.toggle("text-on-surface", !active);
  button.classList.toggle("border-outline-variant/70", !active);
}

function syncDesignerFilters(products) {
  const filterBar = document.getElementById("designer-filter-bar");
  if (!filterBar) return;

  const counts = new Map();
  products.forEach((product) => {
    const key = designerKey(product.designer);
    counts.set(key, (counts.get(key) || 0) + 1);
  });

  filterBar.querySelectorAll(".firestore-designer-filter").forEach((button) => button.remove());
  const knownDesigners = new Set(
    [...filterBar.querySelectorAll(".designer-btn")].map((button) => button.dataset.designer)
  );

  const dynamicDesigners = new Map();
  products.forEach((product) => {
    const key = designerKey(product.designer);
    if (!knownDesigners.has(key)) dynamicDesigners.set(key, product.designer);
  });

  dynamicDesigners.forEach((label, key) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "designer-btn firestore-designer-filter border border-outline-variant/70 bg-transparent text-on-surface font-label-md text-label-md uppercase tracking-[0.14em] px-space-md py-2 whitespace-nowrap transition-colors hover:bg-surface-container";
    button.dataset.designer = key;
    button.textContent = label;
    filterBar.append(button);
  });

  filterBar.querySelectorAll(".designer-btn").forEach((button) => {
    const key = button.dataset.designer || "all";
    const count = key === "all" ? products.length : (counts.get(key) || 0);
    const baseLabel = button.textContent.replace(/\s*\(\d+\)\s*$/, "");
    button.textContent = `${baseLabel} (${count})`;
    button.hidden = key !== "all" && products.length > 0 && count === 0;

    applyFilterState(button, key === activeDesigner);

    button.onclick = () => {
      if (activeDesigner === key) return;
      activeDesigner = key;
      renderProducts(latestProducts);
    };
  });
}

if (sortSelect) {
  sortSelect.addEventListener("change", () => renderProducts(latestProducts));
}

if (searchInput) {
  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value.trim();
    renderProducts(latestProducts);
  });
}

if (catalogMount || homeMount) {
  watchProducts(renderProducts, (error) => {
    console.error("Could not load live catalog listings:", error);
    const notice = document.createElement("p");
    notice.className = "font-body-sm text-body-sm text-error";
    notice.textContent = "Live catalog updates are temporarily unavailable. Showing the archive listings.";
    (catalogMount || homeMount)?.before(notice);
    document.querySelectorAll(".catalog-empty-state").forEach((element) => {
      element.textContent = "The live archive could not be loaded right now.";
    });
  });
}
