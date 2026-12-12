(() => {
  const dialog = document.getElementById('install-dialog');
  const open = document.querySelector('[data-install]');
  const install = document.getElementById('install-now');
  const display = matchMedia('(display-mode: standalone)');
  let promptEvent;
  let installed = false;

  function updateInstall() {
    open.hidden = installed || display.matches || navigator.standalone === true;
    install.hidden = !promptEvent;
    if (open.hidden && dialog.open) dialog.close();
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    updateInstall();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = null;
    updateInstall();
  });
  display.addEventListener('change', updateInstall);
  open.addEventListener('click', () => {
    const android = /Android/i.test(navigator.userAgent);
    document.getElementById('ios-steps').open = !android;
    document.getElementById('android-steps').open = android;
    dialog.showModal();
  });
  install.addEventListener('click', async () => {
    const event = promptEvent;
    if (!event) return;
    promptEvent = null;
    updateInstall();
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === 'accepted') dialog.close();
    } catch {
      // The platform-specific instructions remain available.
      dialog.querySelector('details[open] summary')?.focus();
    }
  });
  updateInstall();

  function showConnection() {
    document.getElementById('network-notice').hidden = navigator.onLine;
    document.body.classList.toggle('offline', !navigator.onLine);
  }
  for (const type of ['online', 'offline', 'pageshow']) window.addEventListener(type, showConnection);
  showConnection();

  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js', {scope: '/', updateViaCache: 'none'})
      .catch(() => console.warn('オフライン起動画面を有効にできませんでした。'));
  }
})();
