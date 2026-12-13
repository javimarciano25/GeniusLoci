(() => {
  "use strict";

  const PHOTO_COUNT = 48;
  const photos = Array.from({ length: PHOTO_COUNT }, (_, index) =>
    String(index + 1).padStart(3, "0")
  );

  // Fisher–Yates with cryptographic random values: a fresh order on every load.
  for (let i = photos.length - 1; i > 0; i -= 1) {
    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const j = random[0] % (i + 1);
    [photos[i], photos[j]] = [photos[j], photos[i]];
  }

  const viewer = document.querySelector("#viewer");
  const layers = [...document.querySelectorAll(".photo")];
  const previousButton = document.querySelector(".nav-previous");
  const nextButton = document.querySelector(".nav-next");
  const gallery = document.querySelector("#gallery");
  const grid = document.querySelector(".gallery-grid");
  const galleryToggle = document.querySelector("#gallery-toggle");
  const soundtrack = document.querySelector("#soundtrack");

  let currentIndex = 0;
  let activeLayer = 0;
  let transitionToken = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let galleryBuilt = false;

  const pathsFor = (id) => ({
    photo: `images/photos/${id}.avif`,
    thumb: `images/thumbs/${id}.webp`,
  });

  function prepareImage(image, id, priority = false) {
    const paths = pathsFor(id);
    image.src = paths.photo;
    image.fetchPriority = priority ? "high" : "auto";
  }

  function preloadNeighbor(offset) {
    const id = photos[(currentIndex + offset + photos.length) % photos.length];
    const preload = new Image();
    prepareImage(preload, id);
  }

  async function showPhoto(nextIndex, immediate = false) {
    currentIndex = (nextIndex + photos.length) % photos.length;
    const token = ++transitionToken;
    const incomingIndex = immediate ? activeLayer : 1 - activeLayer;
    const incoming = layers[incomingIndex];
    const outgoing = layers[activeLayer];

    prepareImage(incoming, photos[currentIndex], true);
    try {
      await incoming.decode();
    } catch {
      // The load event/fallback render still handles unsupported decode paths.
    }
    if (token !== transitionToken) return;

    incoming.classList.add("is-visible");
    if (!immediate && incoming !== outgoing) outgoing.classList.remove("is-visible");
    activeLayer = incomingIndex;

    preloadNeighbor(1);
    preloadNeighbor(-1);
  }

  function changePhoto(direction) {
    void startAudio();
    void showPhoto(currentIndex + direction);
  }

  async function startAudio() {
    if (!soundtrack.paused) return;
    try {
      await soundtrack.play();
    } catch {
      // Sound autoplay is restricted in many browsers; the next gesture retries.
    }
  }

  function buildGallery() {
    if (galleryBuilt) return;
    const fragment = document.createDocumentFragment();

    photos.forEach((id, index) => {
      const button = document.createElement("button");
      const image = document.createElement("img");
      button.type = "button";
      button.className = "gallery-item";
      button.setAttribute("aria-label", `Open photo ${index + 1}`);
      image.src = pathsFor(id).thumb;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.addEventListener("load", () => image.classList.add("is-loaded"), { once: true });
      button.append(image);
      button.addEventListener("click", () => {
        currentIndex = index;
        closeGallery();
        void showPhoto(index);
      });
      fragment.append(button);
    });

    grid.append(fragment);
    galleryBuilt = true;
  }

  function openGallery() {
    void startAudio();
    buildGallery();
    document.body.classList.add("gallery-open");
    gallery.setAttribute("aria-hidden", "false");
    galleryToggle.setAttribute("aria-expanded", "true");
    galleryToggle.setAttribute("aria-label", "Close gallery");
  }

  function closeGallery() {
    document.body.classList.remove("gallery-open");
    gallery.setAttribute("aria-hidden", "true");
    galleryToggle.setAttribute("aria-expanded", "false");
    galleryToggle.setAttribute("aria-label", "Open gallery");
  }

  previousButton.addEventListener("click", () => changePhoto(-1));
  nextButton.addEventListener("click", () => changePhoto(1));
  galleryToggle.addEventListener("click", () => {
    if (document.body.classList.contains("gallery-open")) closeGallery();
    else openGallery();
  });

  viewer.addEventListener(
    "touchstart",
    (event) => {
      const touch = event.changedTouches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      void startAudio();
    },
    { passive: true }
  );

  viewer.addEventListener(
    "touchend",
    (event) => {
      const touch = event.changedTouches[0];
      const deltaX = touch.clientX - touchStartX;
      const deltaY = touch.clientY - touchStartY;
      if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
        changePhoto(deltaX < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("gallery-open")) closeGallery();
    if (!document.body.classList.contains("gallery-open") && event.key === "ArrowLeft") changePhoto(-1);
    if (!document.body.classList.contains("gallery-open") && event.key === "ArrowRight") changePhoto(1);
  });

  document.addEventListener("pointerdown", startAudio, { once: true, passive: true });
  window.addEventListener("load", startAudio, { once: true });
  void showPhoto(0, true);
})();
