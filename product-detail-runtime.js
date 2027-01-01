import { doc, formatPrice, onSnapshot, db, whatsappUrl } from "./firebase.js";

const productId = new URLSearchParams(window.location.search).get("id");

const copyrightYear = document.getElementById("copyright-year");
if (copyrightYear) copyrightYear.textContent = new Date().getFullYear();

const el = (id) => document.getElementById(id);
const setText = (id, value) => {
  const node = el(id);
  if (node) node.textContent = value;
};
const setHidden = (id, hidden) => {
  const node = el(id);
  if (node) node.hidden = hidden;
};

function showNotice(message) {
  let notice = el("live-product-notice");
  if (!notice) {
    notice = document.createElement("p");
    notice.id = "live-product-notice";
    notice.className = "font-body-sm text-body-sm text-error px-margin-mobile md:px-margin pt-space-sm";
    document.querySelector("main")?.prepend(notice);
  }
  notice.textContent = message;
}

function clearNotice() {
  el("live-product-notice")?.remove();
}

function showMissingListing() {
  setText("product-title", "Listing not found");
  setText("product-designer", "Kingslay");
  setText("product-subtitle", "");
  setText("product-status", "Unavailable");
  setText("registry-status", "Not available");
  setText("product-price", "");
  setText("product-currency", "");
  setText("breadcrumb-lot", "Not found");
  setHidden("product-compare-price", true);
  setHidden("archive-discount-badge", true);

  const image = el("main-garment-image");
  if (image) image.hidden = true;
  const thumbnails = el("product-thumbnails");
  if (thumbnails) {
    thumbnails.replaceChildren();
    thumbnails.hidden = true;
  }

  el("product-specs")?.replaceChildren();
  const actions = el("product-acquire");
  if (actions) actions.hidden = true;

  showNotice("This product is no longer available. Please go back to the shop.");
}

if (productId) {
  onSnapshot(
    doc(db, "products", productId),
    (snapshot) => {
      if (!snapshot.exists()) {
        showMissingListing();
        return;
      }
      renderProduct({ id: snapshot.id, ...snapshot.data() });
    },
    (error) => {
      console.error("Could not load the requested listing:", error);
      showNotice("This listing could not be loaded right now. Please try again shortly.");
    }
  );
} else {
  showMissingListing();
  setText("product-title", "No listing selected");
  showNotice("Pick a product from the shop to see its details.");
}

function createRow(label, value) {
  const row = document.createElement("div");
  row.className = "flex items-baseline justify-between gap-space-md py-1.5 border-b border-outline-variant/30 last:border-b-0";

  const heading = document.createElement("span");
  heading.className = "text-body-sm text-on-surface-variant";
  heading.textContent = label;

  const content = document.createElement("span");
  content.className = "text-body-sm text-on-surface text-right";
  content.textContent = value || "Not specified";

  row.append(heading, content);
  return row;
}

function createSpecs(product) {
  const wrap = el("product-specs");
  if (!wrap) return;
  wrap.replaceChildren();

  const rows = [
    ["Season / era", product.era],
    ["Condition", product.condition],
    ["Category", product.category],
    ["Product code", product.lotNumber]
  ].filter(([, value]) => value);

  if (!rows.length) return;
  rows.forEach(([label, value]) => wrap.append(createRow(label, value)));
}

function createDescription(product) {
  const wrap = el("product-description");
  if (wrap) {
    wrap.textContent = product.description || "";
    wrap.hidden = !product.description;
  }
}

/* Older products have one imageUrl. Newer ones also have imageUrls (1 to 3). */
function getProductImages(product) {
  const list = Array.isArray(product.imageUrls)
    ? product.imageUrls.filter((url) => typeof url === "string" && url)
    : [];
  if (list.length) return list.slice(0, 3);
  return product.imageUrl ? [product.imageUrl] : [];
}

function showThumbnails(images, alt) {
  const strip = el("product-thumbnails");
  if (!strip) return;
  strip.replaceChildren();
  if (images.length < 2) {
    strip.hidden = true;
    return;
  }

  const main = el("main-garment-image");
  images.forEach((url, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "w-16 h-16 rounded-xl overflow-hidden border-2 border-transparent bg-surface-container shrink-0";
    button.setAttribute("aria-label", `Show photo ${index + 1}`);
    const thumb = document.createElement("img");
    thumb.className = "w-full h-full object-cover";
    thumb.src = url;
    thumb.alt = `${alt}, photo ${index + 1}`;
    button.append(thumb);
    const setActive = (active) => button.classList.toggle("border-primary", active);
    setActive(index === 0);
    button.addEventListener("click", () => {
      if (main) {
        main.src = url;
        main.alt = alt;
      }
      strip.querySelectorAll("button").forEach((other) => other.classList.remove("border-primary"));
      setActive(true);
    });
    strip.append(button);
  });
  strip.hidden = false;
}

export function renderProduct(product) {
  const name = product.name || "Untitled listing";
  const designer = product.designer || "Kingslay";

  document.title = `${name} | Kingslay`;

  setText("product-title", name);
  setText("product-designer", designer);
  setText("product-subtitle", [product.era, product.condition].filter(Boolean).join(" · "));
  setText("product-status", "For sale");
  setText("registry-status", "For sale");
  setText("breadcrumb-designer", designer);
  setText("breadcrumb-lot", product.lotNumber ? `Ref ${product.lotNumber}` : "Product");

  const productImages = getProductImages(product);
  const image = el("main-garment-image");
  if (image && productImages[0]) {
    image.src = productImages[0];
    image.alt = `${designer}: ${name}`;
  }
  showThumbnails(productImages, `${designer}: ${name}`);
  setHidden("archival-edition-tag", !product.lotNumber);
  setText("archival-edition-tag", product.lotNumber ? `Ref ${product.lotNumber}` : "");

  setText("product-price", formatPrice(product.price, product.currency));
  setText("product-currency", product.currency || "USD");

  const hasReduction =
    Number.isFinite(Number(product.compareAtPrice)) &&
    Number(product.compareAtPrice) > Number(product.price);

  if (hasReduction) {
    setText("product-compare-price", formatPrice(product.compareAtPrice, product.currency));
    setText("archive-discount-badge", `${Math.round((1 - product.price / product.compareAtPrice) * 100)}% OFF`);
  }
  setHidden("product-compare-price", !hasReduction);
  setHidden("archive-discount-badge", !hasReduction);

  createSpecs(product);
  createDescription(product);

  const inquiry = el("product-acquire");
  if (inquiry) {
    inquiry.href = whatsappUrl(product);
    inquiry.target = "_blank";
    inquiry.rel = "noopener noreferrer";
    inquiry.hidden = false;
  }

  clearNotice();
}
