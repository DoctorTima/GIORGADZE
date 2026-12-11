// Кнопки «Поставить BMW у себя во дворе» (первый экран) и «У себя в AR» (поверх ролика на телефоне).
// iPhone и iPad: AR Quick Look со статическим USDZ. Android: Scene Viewer с публичным GLB.
// Компьютер: окно с QR-кодом, который открывает сайт на телефоне.
const dlg = document.getElementById('ar-dialog');
const touchApple = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || touchApple;
const quickLook = Boolean(document.createElement('a').relList?.supports?.('ar')) || iOS;
const android = /Android/i.test(navigator.userAgent);
const GLB = 'https://doctortima.github.io/GIORGADZE/media/BMW_G20_Interactive.glb';
function setup(a) {
  if (!a) return;
  if (quickLook) {
    a.rel = 'ar'; a.href = 'ar/BMW_G20_AR.usdz';
    const img = new Image(1, 1); img.alt = ''; img.src = 'media/studio-front.webp'; img.className = 'ar-ql'; a.prepend(img);
  } else if (android) {
    a.href = 'intent://arvr.google.com/scene-viewer/1.0?file=' + encodeURIComponent(GLB) + '&mode=ar_preferred&title=' + encodeURIComponent('BMW 3 серии G20') + '#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=' + encodeURIComponent(location.href.split('#')[0] + '#osmotr') + ';end;';
  } else if (dlg?.showModal) {
    a.addEventListener('click', e => { e.preventDefault(); dlg.showModal(); });
  }
}
setup(document.getElementById('ar-hero'));
setup(document.getElementById('ar-chip'));
dlg?.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
