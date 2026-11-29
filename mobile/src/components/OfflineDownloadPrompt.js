import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Dimensions, Alert, AppState,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import { getAllGuides } from '../api/firstAidApi';
import { LOCAL_GUIDES, normalizeCategory } from '../data/guideCatalog';
import {
  downloadGuides, collectPictureUrls, missingUrls, estimateMB, pictureSourceHost,
  isPromptDone, markPromptDone,
} from '../utils/offlineGuides';

const { height: SCREEN_H } = Dimensions.get('window');
const RED = '#e74c3c';
const MB = 1024 * 1024;

// Same rule as the Guides list: CPR and Choking always come from the app,
// and a server guide replaces the built-in guide in its category.
const CHOOSER_CATEGORIES = ['cpr', 'choking'];

const countVisibleGuides = (serverList) => {
  const kept = serverList.filter((g) => !CHOOSER_CATEGORIES.includes(normalizeCategory(g.category)));
  const serverCats = new Set(kept.map((g) => normalizeCategory(g.category)));
  const builtIn = LOCAL_GUIDES.filter((g) => !serverCats.has(normalizeCategory(g.category)));
  return kept.length + builtIn.length;
};

const toMB = (bytes) => ((bytes || 0) / MB).toFixed(1);

// Bottom sheet shown on the guest and user home screens.
// It is asked once per account. Switching to another account shows it again.
// accountKey is 'guest' for guests, or the user's id for registered users.
export default function OfflineDownloadPrompt({ accountKey = 'guest' }) {
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState('loading'); // 'loading' | 'ready' | 'ask' | 'downloading'
  const [readyNote, setReadyNote] = useState('builtin'); // 'builtin' | 'saved'
  const [serverList, setServerList] = useState([]);
  const [serverPictures, setServerPictures] = useState(0);
  const [sizeMB, setSizeMB] = useState(0);
  const [source, setSource] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [progress, setProgress] = useState({ doneBytes: 0, totalBytes: 0, done: 0, total: 0 });

  const accountRef = useRef(accountKey);
  accountRef.current = accountKey;
  const runIdRef = useRef(0);
  const downloadingRef = useRef(false);

  const check = async () => {
    if (downloadingRef.current) return;
    const id = ++runIdRef.current;
    const stale = () => id !== runIdRef.current;
    const key = accountRef.current;

    setPhase('loading');
    setErrorMsg('');
    setLoadFailed(false);

    try {
      if (await isPromptDone(key)) {
        if (!stale()) setVisible(false);
        return;
      }
      if (stale()) return;
      setVisible(true);

      const net = await NetInfo.fetch().catch(() => null);
      if (stale()) return;
      if (!net?.isConnected || net.isInternetReachable === false) {
        setLoadFailed(true);
        setErrorMsg('No internet connection. Connect to Wi-Fi or mobile data, then tap Try again.');
        setPhase('ask');
        return;
      }

      let list = [];
      try {
        const data = await getAllGuides({});
        list = (data?.guides || []).filter((g) => g && g.title);
      } catch (e) {
        if (stale()) return;
        const status = e?.response?.status ? ` (HTTP ${e.response.status})` : '';
        const msg = e?.response?.data?.message || e?.message || 'Unknown error';
        console.log('Download prompt: could not load guides:', msg, status);
        setLoadFailed(true);
        setErrorMsg(`Could not reach the server${status}: ${msg}. Tap Try again.`);
        setPhase('ask');
        return;
      }
      if (stale()) return;

      const urls = collectPictureUrls(list);
      const missing = await missingUrls(urls);
      if (stale()) return;

      setServerList(list);
      setSource(pictureSourceHost(urls));
      setServerPictures(missing.length);

      if (urls.length === 0) {
        setReadyNote('builtin');
        setPhase('ready');
        return;
      }
      if (missing.length === 0) {
        setReadyNote('saved');
        setPhase('ready');
        return;
      }

      const mb = await estimateMB(missing);
      if (stale()) return;
      setSizeMB(mb);
      setPhase('ask');
    } catch (e) {
      if (stale()) return;
      console.log('Download prompt check failed:', e?.message || e);
      setLoadFailed(true);
      setErrorMsg(`Something went wrong: ${e?.message || e}`);
      setPhase('ask');
    }
  };

  // Runs when the app opens, when the account changes, and when the app returns from the background.
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => sub.remove();
  }, [accountKey]);

  // "Got it": this account is done. The sheet does not come back for this account.
  const markReady = async () => {
    await markPromptDone(accountRef.current).catch(() => {});
    setVisible(false);
  };

  const startDownload = async () => {
    if (loadFailed) {
      check();
      return;
    }
    const key = accountRef.current;
    downloadingRef.current = true;
    setErrorMsg('');
    setPhase('downloading');
    setProgress({ doneBytes: 0, totalBytes: 0, done: 0, total: 0 });
    try {
      const res = await downloadGuides(serverList, (p) => setProgress(p));
      await markPromptDone(key).catch(() => {});
      setVisible(false);
      Alert.alert(
        'Guides ready offline',
        `${countVisibleGuides(serverList)} guides and ${res.total} pictures (${toMB(res.doneBytes)} MB) are saved on this phone.`
      );
    } catch (e) {
      setPhase('ask');
      setErrorMsg(e?.message || 'Download failed. Check the connection and try again.');
    } finally {
      downloadingRef.current = false;
    }
  };

  if (!visible) return null;

  const guideCount = countVisibleGuides(serverList);
  const pct = progress.totalBytes > 0
    ? Math.min(100, Math.round((progress.doneBytes / progress.totalBytes) * 100))
    : 0;

  const readyText = readyNote === 'saved'
    ? 'The guide pictures are already saved on this phone, so they work without internet.'
    : `The ${guideCount} guides and their pictures are already inside the app. They work without internet, so no download is needed.`;

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <View style={[styles.sheet, phase === 'ready' && styles.sheetShort]}>
        <View style={styles.handle} />

        {phase === 'ready' && (
          <>
            <View style={[styles.iconWrap, styles.iconWrapOk]}>
              <Ionicons name="checkmark-circle" size={34} color="#16a34a" />
            </View>
            <Text style={styles.title}>First aid guides are ready offline</Text>
            <Text style={styles.body}>{readyText}</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={markReady} activeOpacity={0.85}>
              <Ionicons name="checkmark" size={20} color="#fff" />
              <Text style={styles.primaryTxt}>Got it</Text>
            </TouchableOpacity>
          </>
        )}

        {(phase === 'loading' || phase === 'ask' || phase === 'downloading') && (
          <>
            <View style={styles.iconWrap}>
              <Ionicons name="cloud-download" size={32} color={RED} />
            </View>

            <Text style={styles.title}>
              {phase === 'downloading' ? 'Downloading guides…' : 'Download extra guide pictures?'}
            </Text>

            {phase === 'loading' && (
              <View style={styles.progressBox}>
                <ActivityIndicator color={RED} />
                <Text style={styles.progressHint}>Checking the guides…</Text>
              </View>
            )}

            {phase === 'downloading' && (
              <View style={styles.progressBox}>
                <View style={styles.spinRow}>
                  <ActivityIndicator size="small" color={RED} />
                  <Text style={styles.progressMB}>
                    {toMB(progress.doneBytes)} MB of {toMB(progress.totalBytes)} MB
                  </Text>
                </View>
                <View style={styles.bar}>
                  <View style={[styles.barFill, { width: `${pct}%` }]} />
                </View>
                <Text style={styles.progressSub}>
                  {pct}% · picture {progress.done} of {progress.total}
                </Text>
                <Text style={styles.progressHint}>Keep the app open until the download finishes.</Text>
              </View>
            )}

            {phase === 'ask' && (
              <>
                <Text style={styles.body}>
                  Save the extra pictures from the server on this phone so they work without internet.
                </Text>

                {!loadFailed && (
                  <View style={styles.statRow}>
                    <View style={styles.stat}>
                      <Text style={styles.statNum}>{serverPictures}</Text>
                      <Text style={styles.statLbl}>pictures</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.stat}>
                      <Text style={styles.statNum}>{sizeMB.toFixed(1)} MB</Text>
                      <Text style={styles.statLbl}>about</Text>
                    </View>
                  </View>
                )}

                {!!errorMsg && (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle" size={16} color={RED} />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                )}

                {!!source && !loadFailed && <Text style={styles.sourceText}>Server: {source}</Text>}

                <Text style={styles.note}>
                  Once saved, this stays on the phone and cannot be removed. Uninstalling the app deletes it.
                </Text>

                <TouchableOpacity style={styles.primaryBtn} onPress={startDownload} activeOpacity={0.85}>
                  <Ionicons name={loadFailed ? 'refresh' : 'download-outline'} size={20} color="#fff" />
                  <Text style={styles.primaryTxt}>{loadFailed ? 'Try again' : 'Download'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.secondaryBtn} onPress={() => setVisible(false)} activeOpacity={0.7}>
                  <Text style={styles.secondaryTxt}>No thanks</Text>
                </TouchableOpacity>
              </>
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', zIndex: 50 },
  sheet: {
    height: SCREEN_H * 0.56,
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 4,
    borderTopColor: RED,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#f3d6d2',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  sheetShort: { height: SCREEN_H * 0.4 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#e2e8f0', marginBottom: 16 },
  iconWrap: {
    alignSelf: 'center', width: 60, height: 60, borderRadius: 30,
    backgroundColor: '#fdecea', justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  iconWrapOk: { backgroundColor: '#e8f8ef' },
  title: { fontSize: 20, fontWeight: '900', color: '#0f172a', textAlign: 'center' },
  body: { fontSize: 14, color: '#334155', textAlign: 'center', lineHeight: 20, marginTop: 8 },

  statRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  stat: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, height: 36, backgroundColor: '#e2e8f0' },
  statNum: { fontSize: 18, fontWeight: '900', color: RED },
  statLbl: { fontSize: 11, color: '#64748b', marginTop: 2, fontWeight: '600' },

  errorBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 14,
    backgroundColor: '#fdecea', borderRadius: 10, padding: 10, borderLeftWidth: 4, borderLeftColor: RED,
  },
  errorText: { flex: 1, fontSize: 12, color: '#b91c1c', lineHeight: 17 },
  sourceText: { fontSize: 11, color: '#94a3b8', textAlign: 'center', marginTop: 10 },

  note: { fontSize: 12, color: '#64748b', textAlign: 'center', lineHeight: 17, marginTop: 12 },

  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: RED, borderRadius: 14, paddingVertical: 16, marginTop: 16,
  },
  primaryTxt: { color: '#fff', fontSize: 16, fontWeight: '800' },
  secondaryBtn: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  secondaryTxt: { fontSize: 15, fontWeight: '700', color: '#64748b' },

  progressBox: { marginTop: 18, paddingHorizontal: 4, alignItems: 'center' },
  spinRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  progressMB: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  bar: { width: '100%', height: 12, borderRadius: 6, backgroundColor: '#f1f5f9', overflow: 'hidden', marginTop: 18 },
  barFill: { height: 12, backgroundColor: RED, borderRadius: 6 },
  progressSub: { fontSize: 13, color: '#334155', fontWeight: '700', textAlign: 'center', marginTop: 10 },
  progressHint: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 14, lineHeight: 17 },
});