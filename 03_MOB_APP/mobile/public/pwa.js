// Registers the service worker of the web build (the install button lives in the app: PwaInstall.tsx).
(() => {
  if (!("serviceWorker" in navigator)) return;
  let refreshing = false;
  // Only a page that is already controlled reloads when a new worker takes over (a first visit never does)
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  }
  window.addEventListener("load", () => {
    // The script is loaded from the root of the app, next to sw.js
    const worker = new URL("sw.js", document.currentScript ? document.currentScript.src : document.baseURI);
    navigator.serviceWorker.register(worker).catch(() => undefined);
  });
})();
