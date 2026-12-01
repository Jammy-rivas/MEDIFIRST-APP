import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LOCAL_GUIDES } from '../data/guideCatalog';

const PROTOCOL_ORDER = [
  { guideId: 'local_cpr', icon: 'heart' },
  { guideId: 'local_choking', icon: 'warning' },
  { guideId: 'local_burns', icon: 'flame' },
  { guideId: 'local_bleeding', icon: 'bandage' },
  { guideId: 'local_fractures', icon: 'body' },
  { guideId: 'local_seizure', icon: 'pulse' },
  { guideId: 'local_stroke', icon: 'fitness' },
];

// Built once from the bundled catalog. No fetch and no state,
// so the text is the same on the first frame and never changes.
const PROTOCOLS = PROTOCOL_ORDER
  .map((p) => {
    const guide = LOCAL_GUIDES.find((g) => g._id === p.guideId);
    return guide ? { ...p, guide } : null;
  })
  .filter(Boolean);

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

export default function FirstAidProtocols() {
  return (
    <View style={styles.unifiedCard}>
      {PROTOCOLS.map((p, idx) => {
        const variants = Array.isArray(p.guide.variants) ? p.guide.variants : [];
        return (
          <React.Fragment key={p.guideId}>
            <View style={styles.protoBlock}>
              <View style={styles.protoHeader}>
                <View style={styles.tipIcon}>
                  <Ionicons name={p.icon} size={22} color="#e74c3c" />
                </View>
                <View style={styles.tipBody}>
                  <Text style={styles.tipTitle}>{p.guide.title}</Text>
                  <Text style={styles.tipText}>{p.guide.description}</Text>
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
            {idx < PROTOCOLS.length - 1 && <View style={styles.cardDivider} />}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  unifiedCard: { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  cardDivider: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 16 },
  protoBlock: { paddingBottom: 14 },
  protoHeader: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 14, gap: 13, alignItems: 'flex-start' },
  tipIcon: { width: 42, height: 42, justifyContent: 'center', alignItems: 'center', marginTop: 1 },
  tipBody: { flex: 1 },
  tipTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 2, letterSpacing: 0.2 },
  tipText: { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },
  variantBlock: { paddingHorizontal: 16, marginTop: 10 },
  variantTitle: { fontSize: 13, fontWeight: '800', color: '#c0392b', marginBottom: 6, letterSpacing: 0.2 },
  stepRow: { flexDirection: 'row', gap: 10, marginBottom: 10, alignItems: 'flex-start' },
  stepNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fdecea', justifyContent: 'center', alignItems: 'center', marginTop: 1 },
  stepNumTxt: { fontSize: 11, fontWeight: '800', color: '#e74c3c' },
  stepBody: { flex: 1 },
  stepTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a', lineHeight: 18 },
  stepDesc: { fontSize: 12.5, fontWeight: '400', color: '#334155', lineHeight: 18, marginTop: 1 },
});