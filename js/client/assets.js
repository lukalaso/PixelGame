/**
 * Optional sprite loader. Loads in the background, never blocks the game, and a
 * missing or broken file is simply absent: get() returns null and the renderer
 * falls back to its flat shapes.
 */
const images = new Map();

function loadOne(key, src) {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    let timer = null;
    const done = () => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      resolve();
    };
    img.onload = () => {
      if (img.naturalWidth > 0) images.set(key, img);
      done();
    };
    img.onerror = done;
    timer = setTimeout(done, 5000); // never hang on a stuck request
    img.src = src;
  });
}

export const Assets = {
  load(manifest) {
    return Promise.all(Object.entries(manifest).map(([key, src]) => loadOne(key, src)));
  },
  get(key) {
    return images.get(key) || null;
  },
};
