import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, StyleSheet, StatusBar, Platform, RefreshControl,
  ActivityIndicator, TouchableOpacity
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { getUserNotifications } from '../../api/adminApi';
import {
  setUnread, clearUnread, loadSeenIds, computeUnread,
  markAllSeen, markOneSeen, loadDismissedIds,
} from '../../store/notifSlice';

const TYPE_META = {
  emergency: { icon: 'warning',            color: '#e74c3c', bg: '#fdecea', label: 'EMERGENCY' },
  alert:     { icon: 'megaphone',          color: '#e67e22', bg: '#fef5ec', label: 'ADMIN ALERT' },
  update:    { icon: 'refresh-circle',     color: '#2980b9', bg: '#eaf2fd', label: 'SYSTEM UPDATE' },
  info:      { icon: 'information-circle', color: '#27ae60', bg: '#e8f8f5', label: 'INFO' },
};

const FILTERS = ['All', 'Emergency', 'Alerts', 'Updates'];

export default function NotificationsScreen() {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const { isGuest } = useSelector((state) => state.auth);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');
  const [seenIds, setSeenIds] = useState([]);
  const [dismissedIds, setDismissedIds] = useState([]);

  // Fetches the broadcasts once. Called on open and on pull-to-refresh.
  // It does not mark anything as read, so it never triggers another fetch.
  const load = useCallback(async () => {
    try {
      const d = await getUserNotifications();
      const list = d.notifications || [];
      const [seen, dismissed] = await Promise.all([loadSeenIds(), loadDismissedIds()]);
      setItems(list);
      setSeenIds(seen);
      setDismissedIds(dismissed);
      const visible = list.filter((n) => !dismissed.includes(n._id));
      dispatch(setUnread(computeUnread(visible, seen)));
    } catch {
      // Keep whatever is on screen if the request fails.
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dispatch]);

  // Marks one broadcast as read when the user taps it.
  const handleMarkRead = useCallback(async (id) => {
    await markOneSeen(id);
    const next = [...new Set([...seenIds, id])];
    setSeenIds(next);
    const visible = items.filter((n) => !dismissedIds.includes(n._id));
    dispatch(setUnread(computeUnread(visible, next)));
  }, [dispatch, seenIds, items, dismissedIds]);

  // Fetch once when the screen opens.
  useEffect(() => {
    load();
  }, [load]);

  // After the first load finishes, mark the visible broadcasts as read.
  // The short delay lets the NEW badges show briefly. This runs once per load,
  // and it does not fetch anything.
  useEffect(() => {
    if (loading) return;
    const visible = items.filter((n) => !dismissedIds.includes(n._id));
    if (visible.length === 0) return;
    const t = setTimeout(async () => {
      await markAllSeen(visible);
      setSeenIds(visible.map((n) => n._id));
      dispatch(clearUnread());
    }, 600);
    return () => clearTimeout(t);
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Shows only the broadcasts that match the selected filter tab.
  const filteredItems = useMemo(() => {
    const base = items.filter((n) => !dismissedIds.includes(n._id));
    if (activeFilter === 'Emergency') return base.filter((i) => i.type === 'emergency');
    if (activeFilter === 'Alerts')    return base.filter((i) => i.type === 'alert');
    if (activeFilter === 'Updates')   return base.filter((i) => i.type === 'update' || i.type === 'info');
    return base;
  }, [items, activeFilter, dismissedIds]);

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const diffInMins = Math.floor((new Date() - date) / (1000 * 60));
    if (diffInMins < 1) return 'Just now';
    if (diffInMins < 60) return `${diffInMins}m ago`;
    if (diffInMins < 1440) return `${Math.floor(diffInMins / 60)}h ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="#e74c3c" />
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            tintColor="#e74c3c"
          />
        }
      >
        <Header navigation={navigation} />

        <View style={s.cardContainer}>
          {/* Filter tabs */}
          <View style={s.filterContainer}>
            {FILTERS.map((cat) => {
              const isActive = activeFilter === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[s.filterTab, isActive && s.filterTabActive]}
                  onPress={() => setActiveFilter(cat)}
                  activeOpacity={0.7}
                >
                  <Text style={[s.filterTabText, isActive && s.filterTabTextActive]}>{cat}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {loading ? (
            <View style={s.centerLoader}>
              <ActivityIndicator color="#e74c3c" size="large" />
              <Text style={s.loadingTxt}>Syncing Active Notifications...</Text>
            </View>
          ) : filteredItems.length === 0 ? (
            <View style={s.emptyBox}>
              <View style={s.emptyIconCircle}>
                <Ionicons name="notifications-off-outline" size={36} color="#bbb" />
              </View>
              <Text style={s.empty}>
                No {activeFilter !== 'All' ? activeFilter.toLowerCase() : ''} Active Notifications
              </Text>
              <Text style={s.emptySub}>
                {activeFilter === 'All'
                  ? 'Currently, There are no active notification. Any future notifications will be displayed in this section, so you can stay informed about important updates.'
                  : `No recent announcements found under the "${activeFilter}" category.`}
              </Text>
            </View>
          ) : (
            filteredItems.map((n, i) => {
              const m = TYPE_META[n.type] || TYPE_META.info;
              const isUnread = !seenIds.includes(n._id);
              return (
                <TouchableOpacity
                  key={n._id || i}
                  activeOpacity={0.8}
                  onPress={() => isUnread && handleMarkRead(n._id)}
                  style={[
                    s.notifCard,
                    isUnread && { borderLeftWidth: 4, borderLeftColor: m.color, backgroundColor: m.bg },
                  ]}
                >
                  <View style={[s.iconBox, { backgroundColor: m.bg }]}>
                    <Ionicons name={m.icon} size={22} color={m.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={s.cardTopRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                        {isUnread && <View style={s.newDot} />}
                        <Text style={s.title} numberOfLines={1}>{n.title}</Text>
                      </View>
                      <View style={[s.tag, { backgroundColor: m.bg }]}>
                        <Text style={[s.tagTxt, { color: m.color }]}>{m.label}</Text>
                      </View>
                    </View>
                    <Text style={s.msg}>{n.message}</Text>
                    <View style={s.cardBottomRow}>
                      <View style={s.adminBadgeRow}>   
                      </View>
                      <Text style={s.time}>{formatTime(n.createdAt)}</Text>
                    </View>
                    {isUnread && (
                      <View style={s.cardActions}>
                        <View style={s.newBadge}>
                          <Text style={s.newBadgeTxt}>NEW</Text>
                        </View>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>
    </View>
  );
}

const Header = ({ navigation }) => (
  <View style={s.header}>
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
      <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 12 }} hitSlop={8}>
        <Ionicons name="chevron-back" size={24} color="#fff" />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text style={s.welcomeTitle}>Notifications</Text>
        <Text style={s.welcomeSub}>Notification Appear Here</Text>
      </View>
    </View>
  </View>
);

const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#f5f6f8' },
  scroll: { flexGrow: 1, backgroundColor: '#f5f6f8' },

  header: {
    backgroundColor: '#e74c3c',
    paddingTop: Platform.OS === 'ios' ? 52 : (StatusBar.currentHeight || 0) + 25,
    paddingHorizontal: 16,
    paddingBottom: 18,
  },
  welcomeTitle: { fontSize: 18, fontWeight: '800', color: '#fff', marginBottom: 2 },
  welcomeSub:   { fontSize: 12, color: 'rgba(255,255,255,0.85)' },

  filterContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  filterTab: { flex: 1, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  filterTabActive: {
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  filterTabText:       { fontSize: 12, fontWeight: '600', color: '#64748b', textAlign: 'center' },
  filterTabTextActive: { color: '#e74c3c', fontWeight: '800' },

  cardContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 18,
    flex: 1,
    minHeight: 450,
  },

  newBadge:    { backgroundColor: '#e74c3c', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  newBadgeTxt: { fontSize: 10, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },

  notifCard: {
    flexDirection: 'row',
    backgroundColor: '#f8f9fa',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#edf2f7',
    overflow: 'hidden',
  },
  newDot:         { width: 8, height: 8, borderRadius: 4, backgroundColor: '#e74c3c', marginRight: 6 },
  iconBox:        { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  cardTopRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 },
  title:          { fontSize: 14, fontWeight: '800', color: '#1a1a2e', flex: 1 },
  msg:            { fontSize: 13, color: '#4a5568', lineHeight: 18, marginBottom: 6 },
  cardBottomRow:  { flexDirection: 'row', alignItems: 'center' },
  adminBadgeRow:  { flexDirection: 'row', alignItems: 'center', gap: 3 },
  adminSenderTxt: { fontSize: 11, fontWeight: '700', color: '#e74c3c' },
  dotSep:         { marginHorizontal: 6, color: '#ccc', fontSize: 12 },
  time:           { fontSize: 11, color: '#a0aec0', fontWeight: '500' },
  cardActions:    { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  tag:            { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  tagTxt:         { fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },

  centerLoader: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingTxt:   { fontSize: 13, color: '#888', fontWeight: '500' },

  emptyBox:        { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 20 },
  emptyIconCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#f0f4f8', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  empty:           { textAlign: 'center', color: '#1a1a2e', fontSize: 15, fontWeight: '800' },
  emptySub:        { textAlign: 'center', color: '#718096', marginTop: 4, fontSize: 12, lineHeight: 17 },
});