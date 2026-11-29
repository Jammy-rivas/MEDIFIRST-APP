import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Platform,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { API_BASE_URL } from '../../api/axiosConfig';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';


const ADMIN_HEADER = '#0f172a';
const RED = '#e74c3c';

const TYPES = ['all', 'login', 'security', 'admin_action', 'guide', 'hospital', 'broadcast', 'system'];

const TYPE_LABEL = {
  all: 'All',
  login: 'Login',
  security: 'Security',
  admin_action: 'Admin',
  guide: 'Guides',
  hospital: 'Hospitals',
  broadcast: 'Broadcast',
  system: 'System',
};

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return isNaN(d.getTime()) ? '' : d.toLocaleString();
};

export default function SystemLogsScreen({ navigation }) {
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (type) => {
    try {
      setError('');
      const token = await AsyncStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/admin/system-logs?type=${type}&limit=50`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const text = await res.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`Got HTTP ${res.status} from ${API_BASE_URL}. Check the address and that the backend is running.`);
      }

      if (!res.ok || !data.success) {
        throw new Error(data.message || `Could not load logs (HTTP ${res.status}).`);
      }
      setLogs(data.logs || []);
    } catch (e) {
      setError(e.message || 'Could not load logs.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load(filter);
  }, [filter, load]);

  const onRefresh = () => {
    setRefreshing(true);
    load(filter);
  };

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('AdminHome');
  };

  const renderLog = ({ item }) => {
    const who = item.actor?.name || item.actor?.email || 'Unknown';
    return (
      <View style={s.card}>
        <View style={s.cardTop}>
          <Text style={s.action} numberOfLines={1}>{item.action}</Text>
          <Text style={s.typeTag}>{TYPE_LABEL[item.type] || item.type}</Text>
        </View>

        {item.description ? <Text style={s.desc}>{item.description}</Text> : null}

        <Text style={s.line}>Who: {who}{item.actor?.role ? ` (${item.actor.role})` : ''}</Text>
        <Text style={s.line}>Device name: {item.deviceName || 'not sent by app yet'}</Text>
        <Text style={s.time}>{formatDate(item.createdAt)}</Text>
      </View>
    );
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor={ADMIN_HEADER} />

      <SafeAreaView style={s.appHeader} edges={['top']}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={s.hdrInner}>
          <TouchableOpacity onPress={goBack} style={s.backBtn} hitSlop={10} activeOpacity={0.8}>
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={s.hdrTitle}>System Logs</Text>
        </View>
      </SafeAreaView>

      <View style={s.filterWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
          {TYPES.map((t) => {
            const on = filter === t;
            return (
              <TouchableOpacity
                key={t}
                style={[s.chip, on && s.chipOn]}
                onPress={() => setFilter(t)}
                activeOpacity={0.8}
              >
                <Text style={[s.chipTxt, on && s.chipTxtOn]}>{TYPE_LABEL[t]}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={RED} />
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item, idx) => String(item._id || idx)}
          renderItem={renderLog}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={RED} />}
          ListEmptyComponent={
            <View style={s.emptyBox}>
              <Ionicons name="shield-checkmark-outline" size={42} color="#ccc" />
              <Text style={s.emptyTitle}>{error ? 'Could not load logs' : 'No logs yet'}</Text>
              <Text style={s.emptySub}>
                {error || 'Sign in on the app and the entries will appear here.'}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  appHeader: { backgroundColor: ADMIN_HEADER, paddingBottom: 14, paddingHorizontal: 12 },
  hdrInner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 6 },
  backBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center', alignItems: 'center',
  },
  hdrTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },

  filterWrap: { backgroundColor: '#fff', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  filterRow: { paddingHorizontal: 12, gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff' },
  chipOn: { backgroundColor: ADMIN_HEADER, borderColor: ADMIN_HEADER },
  chipTxt: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  chipTxtOn: { color: '#fff' },

  list: { padding: 14, paddingBottom: 30 },
  card: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  action: { flex: 1, fontSize: 14, fontWeight: '800', color: '#0f172a', marginRight: 8 },
  typeTag: { fontSize: 10, fontWeight: '800', color: '#3730a3', backgroundColor: '#e0e7ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  desc: { fontSize: 13, color: '#334155', marginBottom: 6 },
  line: { fontSize: 12, color: '#475569', marginTop: 2 },
  time: { fontSize: 11, color: '#94a3b8', marginTop: 6 },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 50, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#2e261a', marginTop: 10 },
  emptySub: { fontSize: 12, color: '#7a7a7a', textAlign: 'center', marginTop: 4 },
});