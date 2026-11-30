import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getPublicHotlines } from '../api/adminApi';
import { getAllGuides } from '../api/firstAidApi';
import { mergeWithCatalog } from '../data/guideMerge';
import { readSavedGuides } from '../utils/offlineGuides';

const RED = '#e74c3c';

// Built-in hotlines, shown after any hotline the admin adds.
const DEFAULT_NUMBERS = [
  { title: 'Philippine Red Cross', number: '143', sub: 'National Headquarters & Disaster Management' },
  { title: 'National Emergency Hotline', number: '911', sub: 'Police · Ambulance · Fire Department' },
];

// The protocols shown here, in order. They match the Emergency Center tab.
const PROTOCOL_ORDER = [
  { guideId: 'local_cpr', icon: 'heart' },
  { guideId: 'local_choking', icon: 'warning' },
  { guideId: 'local_burns', icon: 'flame' },
  { guideId: 'local_bleeding', icon: 'bandage' },
  { guideId: 'local_fractures', icon: 'body' },
  { guideId: 'local_seizure', icon: 'pulse' },
  { guideId: 'local_stroke', icon: 'fitness' },
];

// Numbered steps, text only. Read-only.
function StepList({ steps }) {
  const list = Array.isArray(steps) ? steps : [];
  return (
    <View>
      {list.map((s, i) => (
        <View key={s.stepNumber ?? i} style={styles.stepRow}>
          <View style={styles.stepNum}>
            <Text style={styles.stepNumTxt}>{s.stepNumber ?? i + 1}</Text>
          </View>
          <View style={styles.stepBody}>
            <Text style={styles.stepTitle}>{s.title}</Text>
            {!!s.description && <Text style={styles.stepDesc}>{s.description}</Text>}
          </View>
        </View>
      ))}
    </View>
  );
}

export default function GuestEmergencyCenter() {
  const [hotlines, setHotlines] = useState(DEFAULT_NUMBERS);
  const [merged, setMerged] = useState(() => mergeWithCatalog([]));

  useEffect(() => {
    let alive = true;

    // Admin-managed hotlines come first, then the built-in ones.
    (async () => {
      try {
        const d = await getPublicHotlines();
        const admin = (d.hotlines || []).map((h) => ({
          title: h.name,
          number: h.number,
          sub: h.description || 'Admin-managed hotline',
        }));
        if (alive) setHotlines([...admin, ...DEFAULT_NUMBERS]);
      } catch {
        // Keep the built-in list.
      }
    })();

    // The guides as the admin manages them. Falls back to the saved copy when offline.
    (async () => {
      try {
        const data = await getAllGuides({});
        const list = (data?.guides || []).filter((g) => g && g.title);
        if (alive) setMerged(mergeWithCatalog(list));
      } catch {
        const saved = await readSavedGuides();
        if (alive) setMerged(mergeWithCatalog(saved));
      }
    })();

    return () => { alive = false; };
  }, []);

  const protocols = PROTOCOL_ORDER
    .map((p) => {
      const guide = merged.find((g) => g._id === p.guideId);
      return guide ? { ...p, guide } : null;
    })
    .filter(Boolean);

  const call = (number) => Linking.openURL(`tel:${String(number).replace(/[\s\-().]/g, '')}`);

  return (
    <View>
      {/* Emergency numbers */}
      <Text style={styles.label}>EMERGENCY NUMBERS</Text>
      <View style={styles.card}>
        <TouchableOpacity style={styles.row} onPress={() => call('911')} activeOpacity={0.82}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Call 911</Text>
            <Text style={styles.rowSub}>Ambulance · Fire · Police</Text>
          </View>
          <Text style={styles.callBadge}>CALL</Text>
        </TouchableOpacity>
        <View style={styles.rowDivider} />
        {hotlines.map((h, idx) => (
          <React.Fragment key={`${h.title}-${h.number}`}>
            <TouchableOpacity style={styles.row} onPress={() => call(h.number)} activeOpacity={0.82}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{h.title}</Text>
                <Text style={styles.rowNumber}>{h.number}</Text>
                <Text style={styles.rowSub}>{h.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#bbb" />
            </TouchableOpacity>
            {idx < hotlines.length - 1 && <View style={styles.rowDivider} />}
          </React.Fragment>
        ))}
      </View>

      {/* First aid protocols, read-only */}
      <Text style={styles.label}>FIRST AID PROTOCOLS</Text>
      <View style={styles.card}>
        {protocols.map((p, idx) => {
          const variants = Array.isArray(p.guide.variants) ? p.guide.variants : [];
          return (
            <React.Fragment key={p.guideId}>
              <View style={styles.protoBlock}>
                <View style={styles.protoHeader}>
                  <View style={styles.protoIcon}>
                    <Ionicons name={p.icon} size={22} color={RED} />
                  </View>
                  <View style={styles.protoBody}>
                    <Text style={styles.protoTitle}>{p.guide.title}</Text>
                    <Text style={styles.protoText}>{p.guide.description}</Text>
                  </View>
                </View>

                {variants.length > 0 ? (
                  variants.map((v) => (
                    <View key={v._id || v.title} style={styles.variantBlock}>
                      <Text style={styles.variantTitle}>
                        {v.variantLabel || v.title}{v.ageNote ? ` · ${v.ageNote}` : ''}
                      </Text>
                      <StepList steps={v.steps} />
                    </View>
                  ))
                ) : (
                  <View style={styles.variantBlock}>
                    <StepList steps={p.guide.steps} />
                  </View>
                )}
              </View>
              {idx < protocols.length - 1 && <View style={styles.rowDivider} />}
            </React.Fragment>
          );
        })}
      </View>

      {/* Disclaimer (no icon) */}
      <Text style={styles.label}>DISCLAIMER</Text>
      <View style={styles.card}>
        <View style={styles.tipBody}>
          <Text style={styles.protoText}>
            This app provides general first-aid guidance for informational purposes only and is not a medical substitute. Always <Text style={{ fontWeight: '700', color: '#c0392b' }}>call 911</Text> or your local emergency number.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, fontWeight: '700', color: '#64748b', letterSpacing: 1, marginLeft: 18, marginTop: 14, marginBottom: 8 },

  card: { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 13 },
  rowDivider: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 16 },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  rowNumber: { fontSize: 13, fontWeight: '600', color: '#0f172a', marginTop: 2 },
  rowSub: { fontSize: 12.5, color: '#0f172a', lineHeight: 18 },
  callBadge: { fontSize: 11, fontWeight: '800', color: '#555', letterSpacing: 0.4 },

  protoBlock: { paddingBottom: 14 },
  protoHeader: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 14, gap: 13, alignItems: 'flex-start' },
  protoIcon: { width: 42, height: 42, justifyContent: 'center', alignItems: 'center' },
  protoBody: { flex: 1 },
  protoTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 2 },
  protoText: { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },
  variantBlock: { paddingHorizontal: 16, marginTop: 10 },
  variantTitle: { fontSize: 13, fontWeight: '800', color: '#c0392b', marginBottom: 6 },

  stepRow: { flexDirection: 'row', gap: 10, marginBottom: 10, alignItems: 'flex-start' },
  stepNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fdecea', justifyContent: 'center', alignItems: 'center', marginTop: 1 },
  stepNumTxt: { fontSize: 11, fontWeight: '800', color: RED },
  stepBody: { flex: 1 },
  stepTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a', lineHeight: 18 },
  stepDesc: { fontSize: 12.5, color: '#334155', lineHeight: 18, marginTop: 1 },

  tipBody: { paddingHorizontal: 16, paddingVertical: 14 },
});