import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPublicHotlines } from '../api/adminApi';
import useCallLogger from '../utils/useCallLogger';
import FirstAidProtocols from './FirstAidProtocols';

const HOTLINES_CACHE_KEY = 'public_hotlines_cache';

const EMERGENCY_NUMBERS = [
  { title: 'Philippine Red Cross', number: '143', sub: 'National Headquarters & Disaster Management' },
  { title: 'National Emergency Hotline', number: '911', sub: 'Police · Ambulance · Fire Department' },
];

function SectionHeader({ title }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

// Guest version of the Emergency Center. Guests can call numbers, but calls are not logged.
export default function GuestEmergencyCenter() {
  // Start from the last saved admin hotlines, so the list is shown on the first frame.
  const [adminHotlines, setAdminHotlines] = useState([]);
  const dialAndLog = useCallLogger({ canLog: false, source: 'emergency' });

  useEffect(() => {
    let alive = true;

    // 1. Show the saved list straight away (no spinner).
    AsyncStorage.getItem(HOTLINES_CACHE_KEY)
      .then((raw) => {
        if (alive && raw) setAdminHotlines(JSON.parse(raw));
      })
      .catch(() => {});

    // 2. Fetch the latest list in the background and save it for next time.
    (async () => {
      try {
        const d = await getPublicHotlines();
        const list = d.hotlines || [];
        if (alive) setAdminHotlines(list);
        await AsyncStorage.setItem(HOTLINES_CACHE_KEY, JSON.stringify(list));
      } catch {
        // Keep whatever is already shown if the request fails.
      }
    })();

    return () => { alive = false; };
  }, []);

  const hotlines = [
    ...adminHotlines.map((h) => ({
      title: h.name, number: h.number, sub: h.description || 'Admin-managed hotline',
    })),
    ...EMERGENCY_NUMBERS,
  ];

  const callNumber = (number, title) => dialAndLog(number, title);

  return (
    <View>
      <SectionHeader title="Emergency Numbers" />

      <View style={styles.unifiedCard}>
        {hotlines.map((e, idx) => (
          <React.Fragment key={`${e.title}-${e.number}`}>
            <TouchableOpacity style={styles.cardRow} onPress={() => callNumber(e.number, e.title)} activeOpacity={0.82}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{e.title}</Text>
                <Text style={styles.rowNumber}>{e.number}</Text>
                <Text style={styles.rowSub}>{e.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#bbb" />
            </TouchableOpacity>
            {idx < hotlines.length - 1 && <View style={styles.cardDivider} />}
          </React.Fragment>
        ))}
      </View>

      <SectionHeader title="First Aid Protocols" />
      <FirstAidProtocols />

      <View style={styles.unifiedCard}>
        <View style={styles.tipRow}>
          <View style={styles.tipIcon}>
            <Ionicons name="alert-circle" size={22} color="#f39c12" />
          </View>
          <View style={styles.tipBody}>
            <Text style={styles.tipTitle}>Disclaimer</Text>
            <Text style={styles.tipText}>
              This app provides general first-aid guidance for informational purposes only and is not a medical substitute. Always <Text style={{ fontWeight: '700', color: '#c0392b' }}>call 911</Text> or your local emergency number.
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { paddingHorizontal: 16, marginTop: 10, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  unifiedCard: { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  cardRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 13 },
  cardDivider: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 16 },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  rowNumber: { fontSize: 13, fontWeight: '600', color: '#0f172a', marginTop: 2 },
  rowSub: { fontSize: 12.5, fontWeight: '400', color: '#0f172a', lineHeight: 18 },
  tipRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 14, gap: 13, alignItems: 'flex-start' },
  tipIcon: { width: 42, height: 42, justifyContent: 'center', alignItems: 'center', marginTop: 1 },
  tipBody: { flex: 1 },
  tipTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', marginBottom: 2, letterSpacing: 0.2 },
  tipText: { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18 },
});