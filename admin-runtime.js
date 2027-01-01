import {
  addDoc,
  auth,
  deleteDoc,
  deleteField,
  doc,
  formatPrice,
  onAuthStateChanged,
  productsCollection,
  serverTimestamp,
  signInWithEmailAndPassword,
  signOut,
  updateDoc,
  watchProducts
} from "./firebase.js";
import { cloudinaryCloudName, cloudinaryUploadPreset } from "./cloudinary-config.js";

const signInPanel = document.getElementById("sign-in-panel");
const signInForm = document.getElementById("sign-in-form");
const signInStatus = document.getElementById("sign-in-status");
const signInButton = document.getElementById("sign-in-submit");
const adminPanel = document.getElementById("admin-panel");
const adminEmail = document.getElementById("admin-email");
const adminUid = document.getElementById("admin-uid");
const signOutButton = document.getElementById("sign-out");

const listingsList = document.getElementById("listings-list");
const listingsEmpty = document.getElementById("listings-empty");
const listingsCount = document.getElementById("listings-count");
const listingsStatus = document.getElementById("listings-status");

const form = document.getElementById("product-form");
const formTitle = document.getElementById("form-title");
const formModeNote = document.getElementById("form-mode-note");
const formStatus = document.getElementById("form-status");
const submitButton = document.getElementById("submit-listing");
const cancelEditButton = document.getElementById("cancel-edit");
const imageInput = document.getElementById("product-image");
const imageLabel = document.getElementById("product-image-label");
const imageHint = document.getElementById("product-image-hint");
const imagePreviews = document.getElementById("image-previews");
const imagePreviewsTitle = document.getElementById("image-previews-title");
const currentImagesWrap = document.getElementById("current-images-wrap");
const currentImages = document.getElementById("current-images");

const maximumImageSize = 10 * 1024 * 1024;
const maximumImages = 3;
const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const maximumImageSide = 1800;
let previewUrls = [];
let listings = [];
let editingId = null;

/* The Firestore rules only permit writes from a signed-in admin, so the
   dashboard stays out of reach until a session exists. */
onAuthStateChanged(auth, (user) => {
  if (!signInPanel || !adminPanel) return;
  signInPanel.hidden = Boolean(user);
  adminPanel.hidden = !user;
  if (user) {
    if (adminEmail) adminEmail.textContent = user.email || "signed-in account";
    if (adminUid) adminUid.textContent = user.uid;
  } else {
    resetForm();
    listings = [];
  }
});

signInForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.getElementById("sign-in-email").value.trim();
  const password = document.getElementById("sign-in-password").value;
  setSignInButtonBusy(true);
  setSignInStatus("Signing in…");
  try {
    await signInWithEmailAndPassword(auth, email, password);
    setSignInStatus("");
    signInForm.reset();
  } catch (error) {
    console.error("Could not sign in:", error);
    setSignInStatus(signInMessage(error), true);
  } finally {
    setSignInButtonBusy(false);
  }
});

signOutButton?.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Could not sign out:", error);
  }
});

function signInMessage(error) {
  switch (error?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "That email and password combination was not accepted.";
    case "auth/operation-not-allowed":
      return "Email/password sign-in is switched off. Enable it in Firebase Console → Authentication → Sign-in method.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a moment, then try again.";
    case "auth/unauthorized-domain":
      return "This domain is not authorised for sign-in. Add it in Firebase Console → Authentication → Settings → Authorized domains.";
    default:
      return error?.message || "Sign-in failed.";
  }
}

function setSignInStatus(message, isError = false) {
  if (!signInStatus) return;
  signInStatus.textContent = message;
  signInStatus.classList.toggle("text-error", isError);
  signInStatus.classList.toggle("text-secondary", !isError);
}

function setSignInButtonBusy(busy) {
  if (!signInButton) return;
  signInButton.disabled = busy;
  signInButton.textContent = busy ? "Signing in…" : "Sign in";
}

/* ---------- Live listing manager ---------- */

watchProducts(
  (products) => {
    listings = products;
    renderListings();
    if (editingId && !products.some((product) => product.id === editingId)) {
      resetForm();
      setStatus("That product no longer exists, so the editor was cleared.", true);
    }
  },
  (error) => {
    console.error("Could not load listings for the dashboard:", error);
    if (listingsEmpty) {
      listingsEmpty.hidden = false;
      listingsEmpty.textContent = "The shop could not be loaded right now.";
    }
  }
);

function renderListings() {
  if (!listingsList) return;

  listingsList.querySelectorAll(".listing-row").forEach((row) => row.remove());

  if (listingsCount) {
    listingsCount.textContent = `${listings.length} product${listings.length === 1 ? "" : "s"}`;
  }
  if (listingsEmpty) {
    listingsEmpty.hidden = listings.length > 0;
    if (listings.length === 0) listingsEmpty.textContent = "No products are published yet. Add one below.";
  }

  listings.forEach((product) => listingsList.append(makeListingRow(product)));
}

function makeListingRow(product) {
  const row = document.createElement("div");
  row.className = "listing-row flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap";
  if (product.id === editingId) row.classList.add("bg-[#fff8f4]");

  const image = document.createElement("img");
  image.className = "listing-media h-20 w-16 shrink-0 rounded-xl border border-[#cdc5bc]";
  image.src = product.imageUrl;
  image.alt = `${product.designer}: ${product.name}`;
  image.loading = "lazy";

  const details = document.createElement("div");
  details.className = "min-w-0 flex-1";
  details.append(makeText("p", "truncate font-medium", product.name));
  details.append(makeText("p", "text-sm text-[#755a1f]", product.designer));
  const meta = [product.category, product.era, product.lotNumber ? `Ref ${product.lotNumber}` : ""]
    .filter(Boolean)
    .join(" · ");
  if (meta) details.append(makeText("p", "mt-1 text-xs text-[#4b463f]", meta));

  const price = makeText("p", "shrink-0 text-sm font-semibold", formatPrice(product.price, product.currency));

  const actions = document.createElement("div");
  actions.className = "flex shrink-0 gap-2";

  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "rounded-full border border-[#cdc5bc] px-4 py-2 text-sm hover:border-[#755a1f] hover:text-[#755a1f]";
  editButton.textContent = "Edit";
  editButton.addEventListener("click", () => startEditing(product));

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "rounded-full border border-[#ba1a1a] px-4 py-2 text-sm text-[#ba1a1a] hover:bg-[#ba1a1a] hover:text-white disabled:opacity-60";
  deleteButton.textContent = "Delete";
  deleteButton.addEventListener("click", () => deleteListing(product, deleteButton));

  actions.append(editButton, deleteButton);
  row.append(image, details, price, actions);
  return row;
}

function makeText(tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  return element;
}

async function deleteListing(product, button) {
  const confirmed = window.confirm(
    `Delete “${product.name}” by ${product.designer}? It will disappear from the catalog immediately and cannot be restored.`
  );
  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Deleting…";
  setListingsStatus("");
  try {
    await deleteDoc(doc(productsCollection, product.id));
    setListingsStatus(`Deleted “${product.name}”.`);
    if (editingId === product.id) resetForm();
  } catch (error) {
    console.error("Could not delete the product:", error);
    button.disabled = false;
    button.textContent = "Delete";
    if (error?.code === "permission-denied") {
      setListingsStatus(permissionMessage(), true);
      return;
    }
    setListingsStatus(error.message || "The product could not be deleted.", true);
  }
}

/* ---------- Add / edit form ---------- */

function startEditing(product) {
  editingId = product.id;

  form.elements.name.value = product.name || "";
  form.elements.designer.value = product.designer || "";
  form.elements.price.value = product.price ?? "";
  form.elements.currency.value = product.currency || "USD";
  form.elements.compareAtPrice.value = product.compareAtPrice ?? "";
  form.elements.category.value = product.category || "";
  form.elements.era.value = product.era || "";
  form.elements.condition.value = product.condition || "";
  form.elements.lotNumber.value = product.lotNumber || "";
  form.elements.description.value = product.description || "";

  clearImagePreview();
  imageInput.value = "";
  imageInput.required = false;
  if (imageLabel) imageLabel.textContent = "Replace images (optional)";
  if (imageHint) imageHint.textContent = "Leave empty to keep the current photos. Pick up to 3 photos; JPG, PNG, WebP, or AVIF, maximum 10 MB each.";

  if (currentImages && currentImagesWrap) {
    currentImages.replaceChildren();
    existingImagesOf(product).forEach((url, index) => {
      const thumb = document.createElement("img");
      thumb.className = "listing-media h-20 w-16 rounded-xl border border-[#cdc5bc]";
      thumb.src = url;
      thumb.alt = `Current image ${index + 1} for ${product.name}`;
      currentImages.append(thumb);
    });
    currentImagesWrap.hidden = false;
  }

  if (formTitle) formTitle.textContent = `Edit “${product.name}”`;
  if (formModeNote) formModeNote.hidden = false;
  if (cancelEditButton) cancelEditButton.hidden = false;
  if (submitButton) submitButton.textContent = "Save changes";

  setStatus("");
  setListingsStatus("");
  renderListings();
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  form.elements.name.focus({ preventScroll: true });
}

function resetForm() {
  editingId = null;
  form?.reset();
  clearImagePreview();
  if (imageInput) {
    imageInput.required = true;
    imageInput.value = "";
  }
  if (imageLabel) imageLabel.textContent = "Product images *";
  if (imageHint) imageHint.textContent = "Pick up to 3 photos. JPG, PNG, WebP, or AVIF; maximum 10 MB each.";
  if (currentImagesWrap) currentImagesWrap.hidden = true;
  currentImages?.replaceChildren();
  if (formTitle) formTitle.textContent = "Add a new product";
  if (formModeNote) formModeNote.hidden = true;
  if (cancelEditButton) cancelEditButton.hidden = true;
  if (submitButton) submitButton.textContent = "Publish product";
  setStatus("");
  renderListings();
}

function clearImagePreview() {
  previewUrls.forEach((url) => URL.revokeObjectURL(url));
  previewUrls = [];
  if (imagePreviews) imagePreviews.replaceChildren();
  if (imagePreviewsTitle) imagePreviewsTitle.hidden = true;
}

function renderImagePreviews(files) {
  clearImagePreview();
  if (!imagePreviews || !files.length) return;
  files.forEach((file, index) => {
    const url = URL.createObjectURL(file);
    previewUrls.push(url);
    const preview = document.createElement("img");
    preview.className = "max-h-40 w-28 rounded-xl object-cover border border-[#cdc5bc]";
    preview.src = url;
    preview.alt = `Selected photo ${index + 1}`;
    imagePreviews.append(preview);
  });
  if (imagePreviewsTitle) imagePreviewsTitle.hidden = false;
}

/* Older products have one imageUrl. Newer ones also have imageUrls (1 to 3). */
function existingImagesOf(product) {
  if (Array.isArray(product?.imageUrls) && product.imageUrls.length) {
    return product.imageUrls.filter(Boolean).slice(0, maximumImages);
  }
  return product?.imageUrl ? [product.imageUrl] : [];
}

function existingPublicIdsOf(product) {
  if (Array.isArray(product?.imagePublicIds) && product.imagePublicIds.length) {
    return product.imagePublicIds.filter(Boolean).slice(0, maximumImages);
  }
  return product?.imagePublicId ? [product.imagePublicId] : [];
}

cancelEditButton?.addEventListener("click", () => resetForm());

imageInput?.addEventListener("change", () => {
  let files = [...(imageInput.files || [])];
  if (files.length > maximumImages) {
    files = files.slice(0, maximumImages);
    const trimmed = new DataTransfer();
    files.forEach((file) => trimmed.items.add(file));
    imageInput.files = trimmed.files;
  }
  renderImagePreviews(files);
});

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus("");

  if (!auth.currentUser) {
    setStatus("Sign in before managing products.", true);
    return;
  }

  if (needsCloudinaryConfig()) {
    setStatus("Add your Cloudinary cloud name and unsigned upload preset in cloudinary-config.js before uploading.", true);
    return;
  }

  const fields = new FormData(form);
  const images = [...(imageInput?.files || [])];
  if (images.length > maximumImages) {
    setStatus(`Choose up to ${maximumImages} photos.`, true);
    return;
  }
  for (const image of images) {
    if (!allowedImageTypes.has(image.type) || image.size > maximumImageSize) {
      setStatus(`Choose JPG, PNG, WebP, or AVIF images smaller than 10 MB. Check “${image.name}”.`, true);
      return;
    }
  }
  if (!images.length && !editingId) {
    setStatus("Choose at least one product image to continue.", true);
    return;
  }

  const price = Number(fields.get("price"));
  const compareAtPrice = fields.get("compareAtPrice") ? Number(fields.get("compareAtPrice")) : null;
  if (!Number.isFinite(price) || price <= 0 ||
      (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice < price))) {
    setStatus("Enter a valid price. The comparison price must be greater than or equal to it.", true);
    return;
  }

  const name = String(fields.get("name")).trim();
  const designer = String(fields.get("designer")).trim();
  const description = String(fields.get("description")).trim();
  if (!name || !designer || !description) {
    setStatus("Product name, designer, and description cannot be blank.", true);
    return;
  }

  const target = editingId;
  const existing = listings.find((product) => product.id === target);
  setBusy(true);
  try {
    let imageUrls = existingImagesOf(existing);
    let imagePublicIds = existingPublicIdsOf(existing);

    if (images.length) {
      imageUrls = [];
      imagePublicIds = [];
      for (let index = 0; index < images.length; index += 1) {
        setStatus(images.length > 1 ? `Uploading image ${index + 1} of ${images.length}…` : "Uploading image…");
        const uploadedImage = await uploadImage(images[index]);
        imageUrls.push(uploadedImage.secure_url);
        imagePublicIds.push(uploadedImage.public_id);
      }
    }

    if (!imageUrls.length || imageUrls.length !== imagePublicIds.length) {
      throw new Error("This product has no image on record. Choose a product image to continue.");
    }

    setStatus(target ? "Saving changes…" : "Saving the product…");
    const listing = {
      name,
      designer,
      price,
      currency: String(fields.get("currency")),
      description,
      imageUrl: imageUrls[0],
      imagePublicId: imagePublicIds[0],
      imageUrls: imageUrls.slice(0, maximumImages),
      imagePublicIds: imagePublicIds.slice(0, maximumImages),
      category: String(fields.get("category") || "").trim(),
      era: String(fields.get("era") || "").trim(),
      condition: String(fields.get("condition") || "").trim(),
      lotNumber: String(fields.get("lotNumber") || "").trim()
    };

    if (target) {
      listing.compareAtPrice = compareAtPrice !== null ? compareAtPrice : deleteField();
      await updateDoc(doc(productsCollection, target), listing);
      resetForm();
      setListingsStatus(`Saved changes to “${name}”.`);
    } else {
      if (compareAtPrice !== null) listing.compareAtPrice = compareAtPrice;
      listing.createdAt = serverTimestamp();
      const saved = await addDoc(productsCollection, listing);
      resetForm();
      setListingsStatus(`Published “${name}”. View it at description.html?id=${encodeURIComponent(saved.id)}.`);
    }
  } catch (error) {
    console.error("Could not save the listing:", error);
    if (error?.code === "permission-denied") {
      setStatus(permissionMessage(), true);
      return;
    }
    const furthest = target ? "The changes were not saved." : "The product was not published.";
    const networkError = error instanceof TypeError || /failed to fetch|network|load failed/i.test(error?.message || "");
    if (networkError && error?.step === "upload") {
      setStatus(`${furthest} The image upload stopped. Check your internet connection, then try again. (${error.message})`, true);
      return;
    }
    if (networkError) {
      setStatus(`${furthest} The connection dropped while saving. Check your internet connection, then try again. (${error.message})`, true);
      return;
    }
    setStatus(error.message ? `${furthest} ${error.message}` : `${furthest} Check Cloudinary and Firestore configuration, then try again.`, true);
  } finally {
    setBusy(false);
  }
});

function needsCloudinaryConfig() {
  return !cloudinaryCloudName || cloudinaryCloudName.startsWith("YOUR_") ||
    !cloudinaryUploadPreset || cloudinaryUploadPreset.startsWith("YOUR_");
}

/* Phone photos are often 5–10 MB. A large file can fail on a slow or unstable
   connection, so shrink it in the browser before the upload starts. */
async function prepareImage(file) {
  if (file.type === "image/jpeg" && file.size <= 1.2 * 1024 * 1024) return file;
  const url = URL.createObjectURL(file);
  try {
    const loaded = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("The image could not be read."));
      img.src = url;
    });
    const scale = Math.min(1, maximumImageSide / Math.max(loaded.naturalWidth, loaded.naturalHeight));
    const width = Math.round(loaded.naturalWidth * scale);
    const height = Math.round(loaded.naturalHeight * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(loaded, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") || "product";
    return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
  } catch (error) {
    console.warn("Could not resize the image; uploading the original file instead:", error);
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function uploadImage(file) {
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/upload`;
  const upload = await prepareImage(file);
  let lastError;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const payload = new FormData();
    payload.append("file", upload, upload.name || "product.jpg");
    payload.append("upload_preset", cloudinaryUploadPreset);
    payload.append("folder", "kingslay/products");
    try {
      const response = await fetch(endpoint, { method: "POST", body: payload });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.secure_url || !result.public_id) {
        const refusal = new Error(result.error?.message || `Cloudinary upload failed (${response.status}).`);
        refusal.step = "upload";
        throw refusal;
      }
      return result;
    } catch (error) {
      lastError = error;
      if (error.step === "upload") break;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }

  if (!lastError.step) lastError.step = "upload";
  throw lastError;
}

function permissionMessage() {
  const uid = auth.currentUser?.uid;
  return uid
    ? `Firestore refused the write. Add UID ${uid} to the admin list in firestore.rules, then publish the rules.`
    : "Firestore refused the write because no one is signed in.";
}

function setStatus(message, isError = false) {
  if (!formStatus) return;
  formStatus.textContent = message;
  formStatus.classList.toggle("text-error", isError);
  formStatus.classList.toggle("text-secondary", !isError);
}

function setListingsStatus(message, isError = false) {
  if (!listingsStatus) return;
  listingsStatus.textContent = message;
  listingsStatus.classList.toggle("text-error", isError);
  listingsStatus.classList.toggle("text-secondary", !isError);
}

function setBusy(busy) {
  if (!submitButton) return;
  submitButton.disabled = busy;
  if (busy) submitButton.textContent = editingId ? "Saving…" : "Publishing…";
  else submitButton.textContent = editingId ? "Save changes" : "Publish product";
  submitButton.classList.toggle("opacity-60", busy);
  submitButton.classList.toggle("cursor-not-allowed", busy);
}
