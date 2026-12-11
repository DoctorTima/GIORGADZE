// Relative to index.html. On your own hosting the files sit next to the page: media/ and ar/.
// In the Claude artifact the 3D model is stored as an asset, so modelFallback points there.
// arBase: folder with static USDZ (BMW_G20_AR.usdz, _white, _gray, _black), trailing slash; if missing, AR is exported on the device.
// androidSceneUrl: optional public HTTPS address of BMW_G20_Master.glb for Android Scene Viewer.
export const assets = {
  model: 'media/BMW_G20_Interactive.glb',
  modelFallback: null,
  motion: 'media/motion-poses.json',
  arBase: 'ar/',
  androidSceneUrl: 'https://doctortima.github.io/GIORGADZE/media/BMW_G20_Interactive.glb'
};
const exists = async url => { try { const r = await fetch(url, { method: 'HEAD', cache: 'no-store' }); return r.ok; } catch { return false; } };
export async function resolveAssets() {
  const [model, ar] = await Promise.all([exists(assets.model), assets.arBase ? exists(assets.arBase + 'BMW_G20_AR.usdz') : false]);
  if (!model && assets.modelFallback) assets.model = assets.modelFallback;
  if (!ar) assets.arBase = null;
  return assets;
}
