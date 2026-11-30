import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SERVER_CACHE_KEY = 'medifirst_server_guides_cache';
// Device-level flag: set when pictures were downloaded. Used by the Guides list banner.
const DOWNLOADED_KEY = 'medifirst_offline_downloaded_v2';
const IMG_DIR = `${FileSystem.documentDirectory}guide-images/`;
const FALLBACK_BYTES_PER_PICTURE = 0.3 * 1024 * 1024;
const TAG_HIDDEN = 'hidden';

const isRemote = (v) => typeof v === 'string' && /^https?:\/\//.test(v);
const isHidden = (g) => (g?.tags || []).includes(TAG_HIDDEN);

const hashString = (str) => {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
};

const extOf = (url) => {
  const m = url.split('?')[0].match(/\.(jpe?g|png|webp|gif)$/i);
  return m ? m[0].toLowerCase() : '.jpg';
};

export const localPathFor = (url) => `${IMG_DIR}${hashString(url)}${extOf(url)}`;

const ensureDir = async () => {
  const info = await FileSystem.getInfoAsync(IMG_DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(IMG_DIR, { intermediates: true });
};

export const readSavedGuides = async () => {
  try {
    const raw = await AsyncStorage.getItem(SERVER_CACHE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

// Points each remote picture to the saved file on the phone, if it was downloaded.
const localizeSteps = async (steps) =>
  Promise.all(
    steps.map(async (st) => {
      if (!isRemote(st.image)) return st;
      const path = localPathFor(st.image);
      const info = await FileSystem.getInfoAsync(path);
      return info.exists ? { ...st, image: path } : st;
    })
  );

// Works on normal guides and on CPR/Choking guides with options.
export const attachLocalImages = async (guides) =>
  Promise.all(
    (guides || []).map(async (g) => {
      const out = { ...g };
      if (Array.isArray(g.steps)) out.steps = await localizeSteps(g.steps);
      if (Array.isArray(g.variants)) {
        out.variants = await Promise.all(
          g.variants.map(async (v) => ({
            ...v,
            steps: Array.isArray(v.steps) ? await localizeSteps(v.steps) : v.steps,
          }))
        );
      }
      return out;
    })
  );

const stepsOf = (g) => [
  ...(g.steps || []),
  ...((g.variants || []).flatMap((v) => v.steps || [])),
  ...(g.cprModes ? Object.values(g.cprModes).flatMap((m) => m?.steps || []) : []),
];

// Hidden guides are never downloaded.
export const visibleOnly = (guides) => (guides || []).filter((g) => g && !isHidden(g));

// Every server picture URL in the visible guides.
export const collectPictureUrls = (guides) => {
  const urls = visibleOnly(guides).flatMap(stepsOf).map((s) => s.image).filter(isRemote);
  return [...new Set(urls)];
};

// Pictures from the list that are not saved on this phone yet.
export const missingUrls = async (urls) => {
  const out = [];
  for (const url of urls) {
    const info = await FileSystem.getInfoAsync(localPathFor(url));
    if (!info.exists) out.push(url);
  }
  return out;
};

// Device-level: true once pictures were downloaded on this phone.
export const isDownloaded = async () => !!(await AsyncStorage.getItem(DOWNLOADED_KEY));

// Per-account: true once this account has answered the prompt.
const promptKey = (accountKey) => `medifirst_prompt_done_v1_${accountKey || 'guest'}`;

export const isPromptDone = async (accountKey) =>
  !!(await AsyncStorage.getItem(promptKey(accountKey)));

export const markPromptDone = async (accountKey) =>
  AsyncStorage.setItem(promptKey(accountKey), new Date().toISOString());

const headSize = async (url) => {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const len = Number(res.headers.get('content-length'));
    return len > 0 ? len : 0;
  } catch {
    return 0;
  }
};

// Estimated download size in MB for the pictures that are not saved yet.
export const estimateMB = async (urls) => {
  if (!urls.length) return 0;
  const sizes = await Promise.all(urls.map(headSize));
  const bytes = sizes.reduce((sum, s) => sum + (s || FALLBACK_BYTES_PER_PICTURE), 0);
  return bytes / (1024 * 1024);
};

// Downloads the pictures that are not saved yet and reports progress in bytes.
const fetchMissing = async (urls, onProgress) => {
  await ensureDir();

  const missing = await missingUrls(urls);
  const sizes = await Promise.all(missing.map(headSize));
  const sizeOf = missing.map((_, i) => sizes[i] || FALLBACK_BYTES_PER_PICTURE);

  let totalBytes = sizeOf.reduce((a, b) => a + b, 0);
  let doneBytes = 0;
  let donePics = urls.length - missing.length;
  let failed = 0;
  let firstError = '';

  const report = (written = 0) => {
    if (onProgress) {
      onProgress({ doneBytes: doneBytes + written, totalBytes, done: donePics, total: urls.length });
    }
  };
  report();

  for (let i = 0; i < missing.length; i++) {
    const url = missing[i];
    const path = localPathFor(url);

    try {
      const task = FileSystem.createDownloadResumable(url, path, {}, (p) => {
        report(p.totalBytesWritten || 0);
      });
      const res = await task.downloadAsync();

      if (!res || res.status >= 400) {
        const reason = `HTTP ${res?.status ?? 'no response'}`;
        console.log('Guide picture download failed:', url, reason);
        await FileSystem.deleteAsync(path, { idempotent: true }).catch(() => {});
        failed += 1;
        firstError = firstError || `${reason} from ${new URL(url).host}`;
        totalBytes -= sizeOf[i];
      } else {
        const info = await FileSystem.getInfoAsync(path);
        const actual = info.size || sizeOf[i];
        doneBytes += actual;
        totalBytes += actual - sizeOf[i];
      }
    } catch (e) {
      const reason = e?.message || String(e);
      console.log('Guide picture download failed:', url, reason);
      await FileSystem.deleteAsync(path, { idempotent: true }).catch(() => {});
      failed += 1;
      firstError = firstError || `${reason} (${url.split('/').slice(0, 3).join('/')})`;
      totalBytes -= sizeOf[i];
    }

    donePics += 1;
    report();
  }

  return { total: urls.length, failed, firstError, totalBytes, doneBytes };
};

// Kept for compatibility. Nothing calls this on screen load anymore.
export const syncMissingPictures = async (guides) => {
  if (!(await isDownloaded())) return null;
  return fetchMissing(collectPictureUrls(guides));
};

// Called only when the user taps Download. Saves the guides, then their pictures.
export const downloadGuides = async (guides, onProgress) => {
  await AsyncStorage.setItem(SERVER_CACHE_KEY, JSON.stringify(guides));
  const res = await fetchMissing(collectPictureUrls(guides), onProgress);

  if (res.failed > 0) {
    throw new Error(
      `${res.failed} of ${res.total} pictures could not be downloaded.` +
        (res.firstError ? ` First error: ${res.firstError}.` : '') +
        ' Check the connection and try again.'
    );
  }

  await AsyncStorage.setItem(DOWNLOADED_KEY, new Date().toISOString());
  return res;
};

export const pictureSourceHost = (urls) => {
  try {
    return urls[0] ? new URL(urls[0]).host : '';
  } catch {
    return '';
  }
};