import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Dimensions, Alert, AppState,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import { getAllGuides } from '../api/firstAidApi';
import { mergeWithCatalog } from '../data/guideMerge';
import {
  downloadGuides, collectPictureUrls, missingUrls, estimateMB, pictureSourceHost,
  isPromptDone, markPromptDone, visibleOnly,
} from '../utils/offlineGuides';

const { height: SCREEN_H } = Dimensions.get('window');
const RED = '#e74c3c';
const MB = 1024 * 1024;

const toMB = (bytes) => ((bytes || 0) / MB).toFixed(1);

// Bottom sheet for guests and registered users. The same component is used for both.
// It shows only when pictures still need to be saved on the phone.
// Once they are saved, it does not appear again. It comes back only when the admin adds new pictures.
export default function OfflineDownloadPrompt({ accountKey = 'guest' }) {
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState('loading'); // 'loading' | 'ask' | 'downloading'
  const [rawList, setRawList] = useState([]);
  const [guideCount, setGuideCount] = useState(0);
  const [newPictures, setNewPictures] = useState(0);
  const [totalPictures, setTotalPictures] = useState(0);
  const [sizeMB, setSizeMB] = useState(0);
  const [source, setSource] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [wasDone, setWasDone] = useState(false);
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
      const done = await isPromptDone(key);
      if (stale()) return;
      setWasDone(done);

      const net = await NetInfo.fetch().catch(() => null);
      if (stale()) return;
      const online = !!net?.isConnected && net.isInternetReachable !== false;

      if (!online) {
        // Offline: a user who already answered is not bothered. Others see the message.
        if (done) return setVisible(false);
        setLoadFailed(true);
        setErrorMsg('No internet connection. Connect to Wi-Fi or mobile data, then tap Try again.');
        setVisible(true);
        setPhase('ask');
        return;
      }

      let raw = [];
      try {
        const data = await getAllGuides({});
        raw = (data?.guides || []).filter((g) => g && g.title);
      } catch (e) {
        if (stale()) return;
        if (done) return setVisible(false);
        const status = e?.response?.status ? ` (HTTP ${e.response.status})` : '';
        const msg = e?.response?.data?.message || e?.message || 'Unknown error';
        console.log('Download prompt: could not load guides:', msg, status);
        setLoadFailed(true);
        setErrorMsg(`Could not reach the server${status}: ${msg}. Tap Try again.`);
        setVisible(true);
        setPhase('ask');
        return;
      }
      if (stale()) return;

      // Pictures come from the server copies. Hidden guides are never counted.
      const urls = collectPictureUrls(raw);
      const missing = await missingUrls(urls);
      if (stale()) return;

      // Nothing to save, or everything is already saved: the prompt stays hidden.
      if (urls.length === 0 || missing.length === 0) {
        setVisible(false);
        return;
      }

      const visibleCount = visibleOnly(mergeWithCatalog(raw)).length;
      const mb = await estimateMB(missing);
      if (stale()) return;

      setRawList(raw);
      setGuideCount(visibleCount);
      setTotalPictures(urls.length);
      setNewPictures(missing.length);
      setSource(pictureSourceHost(urls));
      setSizeMB(mb);
      setVisible(true);
      setPhase('ask');
    } catch (e) {
      if (stale()) return;
      console.log('Download prompt check failed:', e?.message || e);
      setLoadFailed(true);
      setErrorMsg(`Something went wrong: ${e?.message || e}`);
      setVisible(true);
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

  // "No thanks" hides the sheet for this session only. It comes back on the next app open.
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
      const res = await downloadGuides(rawList, (p) => setProgress(p));
      await markPromptDone(key).catch(() => {});
      setVisible(false);
      Alert.alert(
        'Guides saved',
        `${guideCount} guides and ${res.total} pictures (${toMB(res.doneBytes)} MB) now work without internet.`
      );
    } catch (e) {
      setPhase('ask');
      setErrorMsg(e?.message || 'Download failed. Check the connection and try again.');
    } finally {
      downloadingRef.current = false;
    }
  };

  if (!visible) return null;

  const pct = progress.totalBytes > 0
    ? Math.min(100, Math.round((progress.doneBytes / progress.totalBytes) * 100))
    : 0;

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <View style={styles.sheet}>
        <View style={styles.handle} />

        <View style={styles.iconWrap}>
          <Ionicons name="cloud-download" size={32} color={RED} />
        </View>

        <Text style={styles.title}>
          {phase === 'downloading'
            ? 'Saving guides…'
            : wasDone
            ? 'New guide pictures available'
            : 'Download First Aid Guides'}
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
              Save the guide pictures on this phone so they work without internet.
            </Text>

            {!loadFailed && (
              <View style={styles.statRow}>
                <View style={styles.stat}>
                  <Text style={styles.statNum}>{guideCount}</Text>
                  <Text style={styles.statLbl}>guides</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <Text style={styles.statNum}>{newPictures}</Text>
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

            <TouchableOpacity style={styles.primaryBtn} onPress={startDownload} activeOpacity={0.85}>
              <Ionicons name={loadFailed ? 'refresh' : 'download-outline'} size={20} color="#fff" />
              <Text style={styles.primaryTxt}>{loadFailed ? 'Try again' : 'Download'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => setVisible(false)} activeOpacity={0.7}>
              <Text style={styles.secondaryTxt}>No thanks</Text>
            </TouchableOpacity>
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
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#e2e8f0', marginBottom: 16 },
  iconWrap: {
    alignSelf: 'center', width: 60, height: 60, borderRadius: 30,
    backgroundColor: '#fdecea', justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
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