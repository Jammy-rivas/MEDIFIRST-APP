import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView,
  StatusBar, Platform, Linking, Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useProfile, SectionHeader } from './ProfileContext';
import api from '../../api/axiosConfig';
import useCallLogger from '../../utils/useCallLogger';

export default function HistoryScreen() {
  const navigation = useNavigation();
  const { fmtDate } = useProfile();

  // Call history is loaded from the backend (/api/call-logs), so it matches
  // the calls logged from the Emergency Center and the Contacts tab.
  const [calls, setCalls]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const dialAndLog = useCallLogger({
    canLog: true,
    source: 'history',
    onLogged: (log) => setCalls((prev) => [log, ...prev].slice(0, 50)),
  });

  const loadCalls = useCallback(async () => {
    try {
      const r = await api.get('/call-logs');
      setCalls(r.data.logs || []);
    } catch (_) {
      // Keep the list on screen if the request fails.
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadCalls(); }, [loadCalls]));

  const redial = (number, label, source) => dialAndLog(number, label, source);

  const clearAll = () => {
    Alert.alert('Clear History', 'Remove all call history?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: async () => {
        try {
          await api.delete('/call-logs');
          setCalls([]);
        } catch {
          Alert.alert('Error', 'Could not clear call history. Please try again.');
        }
      } },
    ]);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadCalls();
  };

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#e74c3c' }}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <SectionHeader title="Call History" icon="time" onBack={() => navigation.goBack()} />
      </SafeAreaView>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollPad}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#e74c3c" />}
      >
        {calls.length > 0 && (
          <View style={s.secHeader}>
            <TouchableOpacity style={s.clearBtn} onPress={clearAll}>
              <Ionicons name="trash-outline" size={13} color="#e74c3c" />
              <Text style={s.clearBtnTxt}>Clear All</Text>
            </TouchableOpacity>
          </View>
        )}

        {loading && calls.length === 0 ? (
          <View style={s.emptyState}>
            <ActivityIndicator size="large" color="#e74c3c" />
          </View>
        ) : calls.length === 0 ? (
          <View style={s.emptyState}>
            <View style={[s.emptyIconBox, { backgroundColor: 'transparent' }]}>
              <Ionicons name="call-outline" size={35} color="#e74c3c" />
            </View>
            <Text style={s.emptyTitle}>No Calls Yet</Text>
            <Text style={s.emptyDesc}>Calls made through this app will appear here.</Text>
          </View>
        ) : (
          calls.map((e) => {
            const src = e.source || 'emergency';
            const iconName = src === 'contacts' ? 'people' : src === 'hospital' ? 'business' : src === 'home' ? 'home' : 'call';
            const iconBg = src === 'contacts' ? '#e8f4fb' : src === 'hospital' ? '#eefaf8' : src === 'home' ? '#fef5ec' : '#fdecea';
            const iconColor = src === 'contacts' ? '#2980b9' : src === 'hospital' ? '#16a085' : src === 'home' ? '#e67e22' : '#e74c3c';
            return (
              <View key={e.id} style={s.histCard}>
                <View style={s.histIcon}>
                  <Ionicons name={iconName} size={20} color={iconColor} />
                </View>
                <View style={s.histBody}>
                  <Text style={s.histName}>{e.label}</Text>
                  <Text style={s.histNum}>{e.number}</Text>
                  <Text style={s.histTime}>{fmtDate(e.timestamp)}</Text>
                </View>
                <TouchableOpacity style={s.histCallBtn} onPress={() => redial(e.number, e.label, e.source)}>
                  <Ionicons name="call" size={14} color="#fff" />
                </TouchableOpacity>
              </View>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root:         { flex: 1, backgroundColor: '#f0f2f5' },
  scroll:       { flex: 1 },
  scrollPad:    { padding: 14, paddingTop: 16 },
  secHeader:    { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginBottom: 12 },
  clearBtn:     { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#fdecea' },
  clearBtnTxt:  { fontSize: 12, fontWeight: '700', color: '#e74c3c' },
  emptyState:   { alignItems: 'center', paddingVertical: 50 },
  emptyIconBox: { width: 72, height: 72, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  emptyTitle:   { fontSize: 16, fontWeight: '800', color: '#1a1a2e', marginBottom: 5 },
  emptyDesc:    { fontSize: 13, color: '#999', textAlign: 'center' },
  histCard:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 10, gap: 13, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  histIcon:     { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  histBody:     { flex: 1 },
  histName:     { fontSize: 14, fontWeight: '800', color: '#1a1a2e' },
  histNum:      { fontSize: 13, color: '#555', marginTop: 1 },
  histTime:     { fontSize: 11, color: '#aaa', marginTop: 3 },
  histCallBtn:  { width: 38, height: 38, borderRadius: 12, backgroundColor: '#e74c3c', justifyContent: 'center', alignItems: 'center' },
});