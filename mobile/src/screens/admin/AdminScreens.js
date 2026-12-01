import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, Platform, TextInput,
  ActivityIndicator, Alert, SafeAreaView, Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  getAdminActivity, getHospitals, createHospital, updateHospital, deleteHospital,
  getChatbotResponses, createChatbotResponse, updateChatbotResponse, deleteChatbotResponse,
  getAdminUsers, setUserActive, deleteUser, getAdminHotlines, createHotline, updateHotline, deleteHotline,
  getSystemSettings, updateSystemSetting, deleteAdminReport,
} from '../../api/adminApi';
import AdminContentScreen from './AdminContentScreen';
import api from '../../api/axiosConfig';
import { LOCAL_GUIDES, normalizeCategory } from '../../data/guideCatalog';

// Goes back if there is a previous screen, otherwise opens the Admin Home screen.
const goBackSafe = (navigation) => {
  if (navigation.canGoBack()) navigation.goBack();
  else navigation.navigate('AdminHome');
};

// Icon for each guide category (same icons as the user Guides screen).
const GUIDE_ICONS = {
  cpr: 'heart',
  choking: 'warning',
  burns: 'flame',
  bleeding: 'bandage',
  fractures: 'body',
  seizures: 'pulse',
  stroke: 'fitness',
};

const CATEGORY_NAMES = {
  cpr: 'CPR',
  choking: 'Choking',
  burns: 'Burns',
  bleeding: 'Bleeding',
  fractures: 'Fractures',
  seizures: 'Seizure',
  seizure: 'Seizure',
  stroke: 'Stroke',
};

// User status rules (based on the last login, as described in the manuscript).
const ACTIVE_DAYS = 30;

const statusOf = (u) => {
  if (u.isActive === false) return { label: 'Disabled', on: false };
  if (!u.lastLogin) return { label: 'Never logged in', on: false };
  const days = (Date.now() - new Date(u.lastLogin).getTime()) / 86400000;
  return days <= ACTIVE_DAYS
    ? { label: 'Active', on: true }
    : { label: 'Inactive', on: false };
};

const timeAgo = (value) => {
  if (!value) return 'never';
  const d = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  if (d <= 0) return 'today';
  if (d === 1) return '1 day ago';
  return `${d} days ago`;
};

// ── Header ──
const Header = ({ title, onBack }) => (
  <SafeAreaView style={hStyles.bar} edges={['top']}>
    <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
    {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
    <View style={hStyles.row}>
      <TouchableOpacity onPress={onBack} style={hStyles.back} hitSlop={10} activeOpacity={0.8}>
        <Ionicons name="chevron-back" size={20} color="#fff" />
      </TouchableOpacity>
      <Text style={hStyles.title}>{title}</Text>
      <View style={{ width: 36 }} />
    </View>
  </SafeAreaView>
);

const hStyles = StyleSheet.create({
  bar: { backgroundColor: '#0f172a', paddingBottom: 14, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingTop: 6 },
  back: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center', alignItems: 'center',
  },
  title: { flex: 1, textAlign: 'center', color: '#fff', fontSize: 16, fontWeight: '800' },
});

// ── Card ──
const Card = ({ icon, iconColor, iconBg, title, subtitle, right }) => (
  <View style={gStyles.card}>
    {icon && (
      <View style={[gStyles.iconBox, { backgroundColor: iconBg || '#f1f5f9' }]}>
        <Ionicons name={icon} size={18} color={iconColor || '#475569'} />
      </View>
    )}
    <View style={{ flex: 1, marginRight: 8 }}>
      <Text style={gStyles.cardTitle} numberOfLines={1}>{title}</Text>
      {subtitle ? <Text style={gStyles.cardSub} numberOfLines={2}>{subtitle}</Text> : null}
    </View>
    {right}
  </View>
);

const gStyles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0', elevation: 1 },
  iconBox: { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  cardTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  cardSub: { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18, marginTop: 2 },
});

// ── Edit sheet (used by hotlines, hospitals, and chatbot responses) ──
function EditSheet({ visible, title, fields, onChange, onSave, onClose, saving }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={scr.modalBackdrop}>
        <View style={scr.modalBox}>
          <View style={scr.modalHead}>
            <Text style={scr.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={20} color="#64748b" />
            </TouchableOpacity>
          </View>

          {fields.map((f) => (
            <View key={f.key}>
              <Text style={scr.fieldLbl}>{f.label}</Text>
              <TextInput
                style={scr.input}
                value={f.value}
                onChangeText={(v) => onChange(f.key, v)}
                placeholder={f.placeholder}
                placeholderTextColor="#94a3b8"
                keyboardType={f.keyboardType || 'default'}
              />
            </View>
          ))}

          <View style={scr.modalActions}>
            <TouchableOpacity style={[scr.modalBtn, { backgroundColor: '#e2e8f0' }]} onPress={onClose}>
              <Text style={[scr.modalBtnTxt, { color: '#475569' }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[scr.modalBtn, { backgroundColor: '#0f172a' }]} onPress={onSave} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={scr.modalBtnTxt}>Save Changes</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 1. INCIDENT & CONCERN REPORTS (All / Concern / Feedback in one screen)
// ════════════════════════════════════════════════════════════════════════════
const FILTERS = ['All', 'Concern', 'Feedback'];

function ReportsScreen({ navigation, route }) {
  const [reports, setReports] = useState(route.params?.reports || []);
  const [filter, setFilter] = useState('All');

  const handleDeleteReport = (item) => {
    Alert.alert(
      'Delete Report',
      `Delete report "${item.subject || item.type || 'Report'}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const targetId = item._id || item.id;
              if (targetId) {
                const res = await deleteAdminReport(targetId);
                console.log('Delete report response:', res);
              }
              setReports((prev) => prev.filter((r) => String(r._id || r.id || r) !== String(targetId)));
            } catch (e) {
              console.log('Delete report error:', e);
              Alert.alert('Error', e.response?.data?.message || 'Failed to delete report.');
            }
          },
        },
      ]
    );
  };

  const list = useMemo(() => {
    if (filter === 'Feedback') return reports.filter((r) => (r.type || '') === 'feedback');
    if (filter === 'Concern') return reports.filter((r) => (r.type || '') !== 'feedback');
    return reports;
  }, [reports, filter]);

  return (
    <View style={scr.root}>
      <Header title="User Feedback & Concerns" onBack={() => goBackSafe(navigation)} />

      <View style={scr.pad}>
        <View style={scr.filterRow}>
          {FILTERS.map((f) => {
            const on = filter === f;
            const count =
              f === 'All'
                ? reports.length
                : f === 'Feedback'
                ? reports.filter((r) => (r.type || '') === 'feedback').length
                : reports.filter((r) => (r.type || '') !== 'feedback').length;
            return (
              <TouchableOpacity
                key={f}
                style={[scr.filterBtn, on && scr.filterBtnOn]}
                onPress={() => setFilter(f)}
                activeOpacity={0.8}
              >
                <Text style={[scr.filterTxt, on && scr.filterTxtOn]}>
                  {f} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerStyle={[scr.pad, { paddingTop: 0 }]}>
        {list.length === 0 ? (
          <Text style={scr.empty}>No {filter === 'All' ? '' : filter.toLowerCase() + ' '}reports yet.</Text>
        ) : (
          <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden' }}>
            {list.map((r, i) => {
              const isFeedback = (r.type || '') === 'feedback';
              const dateStr = r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '';
              return (
                <React.Fragment key={r._id || i}>
                  {i > 0 && <View style={{ height: 1, backgroundColor: '#e2e8f0' }} />}
                  <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
                    <View style={{ marginRight: 12 }}>
                      <Ionicons name={isFeedback ? 'chatbox-ellipses' : 'document-text'} size={22} color={isFeedback ? '#f39c12' : '#8e44ad'} />
                    </View>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={[scr.cardTitle, { fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 }]} numberOfLines={1}>{r.subject || r.type || 'Report'}</Text>
                      {r.rating ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2, marginBottom: 2 }}>
                          {[1, 2, 3, 4, 5].map((st) => (
                            <Ionicons key={st} name={st <= r.rating ? 'star' : 'star-outline'} size={13} color={st <= r.rating ? '#f39c12' : '#cbd5e1'} />
                          ))}
                          <Text style={{ fontSize: 11, color: '#f39c12', fontWeight: '700', marginLeft: 4 }}>{r.rating}/5</Text>
                        </View>
                      ) : null}
                      <Text style={[scr.cardDesc, { fontSize: 13, fontWeight: '500', color: '#0f172a', lineHeight: 18, marginTop: 2 }]} numberOfLines={2}>{r.message || ''}</Text>
                      {dateStr ? <Text style={{ fontSize: 11, color: '#64748b', marginTop: 3, fontWeight: '500' }}>{dateStr}</Text> : null}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 11, color: '#64748b', fontWeight: '600' }}>{r.status || 'new'}</Text>
                      <TouchableOpacity
                        onPress={() => handleDeleteReport(r)}
                        style={{ padding: 6 }}
                        hitSlop={10}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="trash-outline" size={16} color="#e74c3c" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </React.Fragment>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// Both menu entries open the same screen. It always starts on "All".
export function AdminReports(props) {
  return <ReportsScreen {...props} />;
}

export function AdminConcerns(props) {
  return <ReportsScreen {...props} />;
}

// ════════════════════════════════════════════════════════════════════════════
// 2. FIRST-AID USAGE ANALYTICS (7 guides, from the guide catalog)
// ════════════════════════════════════════════════════════════════════════════
export function AdminUsage({ navigation }) {
  const [views, setViews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await api.get('/admin/guide-views');
        if (alive) setViews(res.data?.views || []);
      } catch {
        /* keep zero counts if the server is unreachable */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  // One row per built-in guide (7 rows). Views of any published guide in the same category count toward that row.
  const rows = useMemo(() => {
    const totals = {};
    views.forEach((v) => {
      const key = normalizeCategory(v.category || '');
      if (key) totals[key] = (totals[key] || 0) + (v.count || 0);
    });
    return LOCAL_GUIDES
      .map((g) => ({ ...g, views: totals[normalizeCategory(g.category)] || 0 }))
      .sort((a, b) => b.views - a.views || (a.title || '').localeCompare(b.title || ''));
  }, [views]);

  return (
    <View style={scr.root}>
      <Header title="First-Aid Usage Analytics" onBack={() => goBackSafe(navigation)} />
      <ScrollView contentContainerStyle={scr.pad}>
        {loading ? (
          <View style={scr.center}><ActivityIndicator color="#e74c3c" /></View>
        ) : (
          rows.map((g) => {
            const key = normalizeCategory(g.category);
            const icon = GUIDE_ICONS[key] || 'medical';
            return (
              <View key={g._id} style={scr.usageRow}>
                <Ionicons name={icon} size={22} color="#000" />
                <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                  <Text style={gStyles.cardTitle} numberOfLines={1}>{g.title}</Text>
                  <Text style={gStyles.cardSub}>{CATEGORY_NAMES[key] || g.category}</Text>
                </View>
                <Text style={scr.views}>{g.views} {g.views === 1 ? 'view' : 'views'}</Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 3. MANAGE FIRST-AID CONTENT (its own file)
// ════════════════════════════════════════════════════════════════════════════
export const AdminContent = AdminContentScreen;

// ════════════════════════════════════════════════════════════════════════════
// 4. EMERGENCY ACTIVITY LOGS
// ════════════════════════════════════════════════════════════════════════════
export function AdminActivity({ navigation }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const d = await getAdminActivity();
      setLogs(d.logs || []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <View style={scr.root}>
        <Header title="Emergency Activity Logs" onBack={() => goBackSafe(navigation)} />
        <View style={scr.center}><ActivityIndicator color="#e74c3c" /></View>
      </View>
    );
  }

  return (
    <View style={scr.root}>
      <Header title="Emergency Activity Logs" onBack={() => goBackSafe(navigation)} />
      <ScrollView contentContainerStyle={scr.pad}>
        {logs.length === 0 ? (
          <Text style={scr.empty}>No activity logged yet.</Text>
        ) : (
          logs.map((l, i) => (
            <Card
              key={l._id || i}
              icon="pulse"
              iconColor="#16a085"
              iconBg="transparent"
              title={l.description || l.action || 'Emergency Event'}
              subtitle={`${l.category || 'System'} · ${l.createdAt ? new Date(l.createdAt).toLocaleString() : ''}`}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 5. HOSPITAL LOCATOR DATA (add, edit, delete)
// ════════════════════════════════════════════════════════════════════════════
export function AdminHospitals({ navigation }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState(null);
  const [editSaving, setEditSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await getHospitals();
      setList(d.hospitals || []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!name.trim()) return Alert.alert('Missing Field', 'Hospital name is required.');
    try {
      setSaving(true);
      await createHospital({ name: name.trim(), city: city.trim(), phone: phone.trim(), type: 'hospital', emergencyRoom: true });
      setName(''); setCity(''); setPhone('');
      await load();
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.message || e?.message || 'Could not add hospital.');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (h) => setEditing({ _id: h._id, name: h.name || '', city: h.city || '', phone: h.phone || '' });

  const saveEdit = async () => {
    if (!editing.name.trim()) return Alert.alert('Missing Field', 'Hospital name is required.');
    try {
      setEditSaving(true);
      const clean = { name: editing.name.trim(), city: editing.city.trim(), phone: editing.phone.trim() };
      await updateHospital(editing._id, clean);
      setList((p) => p.map((x) => (x._id === editing._id ? { ...x, ...clean } : x)));
      setEditing(null);
      Alert.alert('Saved', 'Hospital updated on the server.');
    } catch (e) {
      Alert.alert('Not Saved', e?.response?.data?.message || 'The server did not save this change. Try again.');
    } finally {
      setEditSaving(false);
    }
  };

  const remove = (h) =>
    Alert.alert('Delete Hospital', `Delete "${h.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteHospital(h._id);
            setList((p) => p.filter((x) => x._id !== h._id));
          } catch {
            Alert.alert('Error', 'Delete failed.');
          }
        },
      },
    ]);

  if (loading) {
    return (
      <View style={scr.root}>
        <Header title="Hospital Locator Data" onBack={() => goBackSafe(navigation)} />
        <View style={scr.center}><ActivityIndicator color="#e74c3c" /></View>
      </View>
    );
  }

  return (
    <View style={scr.root}>
      <Header title="Hospital Locator Data" onBack={() => goBackSafe(navigation)} />

      <View style={scr.formBox}>
        <Text style={scr.formTitle}>Add New Emergency Facility</Text>
        <TextInput style={scr.input} placeholder="Hospital name" placeholderTextColor="#94a3b8" value={name} onChangeText={setName} />
        <TextInput style={scr.input} placeholder="City or location" placeholderTextColor="#94a3b8" value={city} onChangeText={setCity} />
        <TextInput style={scr.input} placeholder="Phone number" placeholderTextColor="#94a3b8" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <TouchableOpacity style={scr.addBtn} onPress={add} disabled={saving} activeOpacity={0.85}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={scr.addBtnTxt}>Save Hospital</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={scr.pad}>
        {list.length === 0 ? (
          <Text style={scr.empty}>No hospitals in the directory yet.</Text>
        ) : (
          list.map((h, i) => (
            <Card
              key={h._id || i}
              icon="business"
              iconColor="#000"
              iconBg="transparent"
              title={h.name || 'Unnamed hospital'}
                            subtitle={[h.city, h.phone].filter(Boolean).join(' · ') || 'No city or phone listed'}
              right={
                <View style={scr.textBtns}>
                  <TouchableOpacity onPress={() => openEdit(h)} activeOpacity={0.6}>
                    <Text style={scr.actionTxt}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => remove(h)} activeOpacity={0.6}>
                    <Text style={scr.actionTxt}>Delete</Text>
                  </TouchableOpacity>
                </View>
              }
            />
          ))
        )}
      </ScrollView>

      <EditSheet
        visible={!!editing}
        title="Edit Hospital"
        saving={editSaving}
        onClose={() => setEditing(null)}
        onSave={saveEdit}
        onChange={(key, value) => setEditing((p) => ({ ...p, [key]: value }))}
        fields={[
          { key: 'name', label: 'Hospital name', value: editing?.name || '', placeholder: 'Hospital name' },
          { key: 'city', label: 'City or location', value: editing?.city || '', placeholder: 'City or location' },
          { key: 'phone', label: 'Phone number', value: editing?.phone || '', placeholder: 'Phone number', keyboardType: 'phone-pad' },
        ]}
      />
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 6. AI CHATBOT KNOWLEDGE BASE (matches Table 12 and module item 6)
// ════════════════════════════════════════════════════════════════════════════
export function AdminChatbot({ navigation }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [intent, setIntent] = useState('');
  const [category, setCategory] = useState('');
  const [keywords, setKeywords] = useState('');
  const [priority, setPriority] = useState('0');
  const [answer, setAnswer] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await getChatbotResponses();
      setList(d.responses || []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Converts the form text into the shape the server expects.
  const build = (f) => ({
    intent: (f.intent || '').trim(),
    category: (f.category || '').trim(),
    keywords: String(f.keywords || '')
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean),
    priority: Number(f.priority) || 0,
    answer: (f.answer || '').trim(),
  });

  const add = async () => {
    const payload = build({ intent, category, keywords, priority, answer });
    if (!payload.intent || !payload.answer) {
      return Alert.alert('Missing Fields', 'Intent and answer are required.');
    }
    try {
      setSaving(true);
      await createChatbotResponse(payload);
      setIntent(''); setCategory(''); setKeywords(''); setPriority('0'); setAnswer('');
      await load();
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.message || 'Could not add response.');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (c) =>
    setEditing({
      _id: c._id,
      intent: c.intent || '',
      category: c.category || '',
      keywords: (c.keywords || []).join(', '),
      priority: String(c.priority ?? 0),
      answer: c.answer || '',
    });

  const saveEdit = async () => {
    const payload = build(editing);
    if (!payload.intent || !payload.answer) {
      return Alert.alert('Missing Fields', 'Intent and answer are required.');
    }
    try {
      setEditSaving(true);
      await updateChatbotResponse(editing._id, payload);
      setEditing(null);
      await load();
    } catch (e) {
      Alert.alert('Not Saved', e?.response?.data?.message || 'Could not save the change.');
    } finally {
      setEditSaving(false);
    }
  };

  const toggleActive = async (c) => {
    try {
      await updateChatbotResponse(c._id, { isActive: !c.isActive });
      setList((p) => p.map((x) => (x._id === c._id ? { ...x, isActive: !c.isActive } : x)));
    } catch {
      Alert.alert('Error', 'Could not update status.');
    }
  };

  const remove = (c) =>
    Alert.alert('Delete Response', `Delete "${c.intent}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteChatbotResponse(c._id);
            setList((p) => p.filter((x) => x._id !== c._id));
          } catch {
            Alert.alert('Error', 'Delete failed.');
          }
        },
      },
    ]);

  if (loading) {
    return (
      <View style={scr.root}>
        <Header title="AI Chatbot Knowledge Base" onBack={() => goBackSafe(navigation)} />
        <View style={scr.center}><ActivityIndicator color="#e74c3c" /></View>
      </View>
    );
  }

  return (
    <View style={scr.root}>
      <Header title="AI Chatbot Knowledge Base" onBack={() => goBackSafe(navigation)} />
      <ScrollView contentContainerStyle={scr.pad}>
        <View style={scr.formBox}>
          <Text style={scr.formTitle}>Add Keyword Triggered Response</Text>
          <TextInput style={scr.input} placeholder="Intent (e.g. cpr_steps)" placeholderTextColor="#94a3b8" value={intent} onChangeText={setIntent} autoCapitalize="none" />
          <TextInput style={scr.input} placeholder="Category (e.g. cpr)" placeholderTextColor="#94a3b8" value={category} onChangeText={setCategory} autoCapitalize="none" />
          <TextInput style={scr.input} placeholder="Keywords, comma separated (e.g. cpr, cardiac arrest)" placeholderTextColor="#94a3b8" value={keywords} onChangeText={setKeywords} autoCapitalize="none" />
          <TextInput style={scr.input} placeholder="Priority (higher is checked first)" placeholderTextColor="#94a3b8" value={priority} onChangeText={setPriority} keyboardType="numeric" />
          <TextInput style={[scr.input, { height: 90 }]} placeholder="Answer text" placeholderTextColor="#94a3b8" value={answer} onChangeText={setAnswer} multiline />
          <TouchableOpacity style={scr.addBtn} onPress={add} disabled={saving} activeOpacity={0.85}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={scr.addBtnTxt}>Save Response</Text>}
          </TouchableOpacity>
        </View>
        {list.length === 0 ? (
          <Text style={scr.empty}>No chatbot responses configured yet.</Text>
        ) : (
          list.map((c, i) => (
            <Card
              key={c._id || i}
              icon="chatbubbles"
              iconColor={c.isActive ? '#e74c3c' : '#94a3b8'}
              iconBg="transparent"
              title={c.intent}
              subtitle={`${c.category ? `${c.category} · ` : ''}Priority ${c.priority ?? 0} · ${(c.keywords || []).join(', ') || 'no keywords'}`}
              right={
                <View style={scr.rowBtns}>
                  <TouchableOpacity
                    style={[scr.toggleBtn, c.isActive ? scr.toggleOn : scr.toggleOff]}
                    onPress={() => toggleActive(c)}
                    activeOpacity={0.8}
                  >
                    <Text style={scr.toggleTxt}>{c.isActive ? 'Active' : 'Off'}</Text>
                  </TouchableOpacity>
                  <View style={scr.textBtns}>
                    <TouchableOpacity onPress={() => openEdit(c)} activeOpacity={0.6}>
                      <Text style={scr.actionTxt}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => remove(c)} activeOpacity={0.6}>
                      <Text style={scr.actionTxt}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              }
            />
          ))
        )}
      </ScrollView>

      <EditSheet
        visible={!!editing}
        title="Edit Chatbot Response"
        saving={editSaving}
        onClose={() => setEditing(null)}
        onSave={saveEdit}
        onChange={(key, value) => setEditing((p) => ({ ...p, [key]: value }))}
        fields={[
          { key: 'intent', label: 'Intent', value: editing?.intent || '', placeholder: 'e.g. cpr_steps' },
          { key: 'category', label: 'Category', value: editing?.category || '', placeholder: 'e.g. cpr' },
          { key: 'keywords', label: 'Keywords (comma separated)', value: editing?.keywords || '', placeholder: 'cpr, cardiac arrest' },
          { key: 'priority', label: 'Priority (higher is checked first)', value: editing?.priority || '0', placeholder: '0', keyboardType: 'numeric' },
          { key: 'answer', label: 'Answer', value: editing?.answer || '', placeholder: 'Answer text' },
        ]}
      />
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 7. USER MANAGEMENT (status based on last login)
// ════════════════════════════════════════════════════════════════════════════
export function AdminUsers({ navigation }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const d = await getAdminUsers();
      setUsers(d.users || []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Turns the account off or on. Separate from the Active status, which comes from the last login.
  const toggleAccount = (u) => {
    const turningOff = u.isActive !== false;
    Alert.alert(
      turningOff ? 'Disable Account' : 'Enable Account',
      `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: turningOff ? 'Disable' : 'Enable',
          style: 'destructive',
          onPress: async () => {
            try {
              await setUserActive(u._id, !turningOff);
              setUsers((p) => p.map((x) => (x._id === u._id ? { ...x, isActive: !turningOff } : x)));
            } catch (e) {
              console.log('Toggle account error:', e?.response?.status, e?.response?.data || e?.message);
              Alert.alert(
                'Could not update the account',
                e?.response?.data?.message || e?.message || 'Unknown error. Check the Metro terminal.'
              );
            }
          },
        },
      ]
    );
  };

  const removeUser = (u) => {
    Alert.alert(
      'Delete Account',
      `Permanently delete account for ${(`${u.firstName || ''} ${u.lastName || ''}`).trim() || u.email}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteUser(u._id);
              setUsers((p) => p.filter((x) => x._id !== u._id));
            } catch {
              Alert.alert('Error', 'Could not delete the account.');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={scr.root}>
        <Header title="User Management" onBack={() => goBackSafe(navigation)} />
        <View style={scr.center}><ActivityIndicator color="#e74c3c" /></View>
      </View>
    );
  }

  const activeCount = users.filter((u) => statusOf(u).on).length;
  return (
    <View style={scr.root}>
      <Header title="User Account Management" onBack={() => goBackSafe(navigation)} />
      <ScrollView contentContainerStyle={scr.pad}>
        <Text style={scr.note}>
          {users.length} accounts · {activeCount} active (signed in within {ACTIVE_DAYS} days)
        </Text>
        {users.length === 0 ? (
          <Text style={scr.empty}>No users found.</Text>
        ) : (
          users.map((u, i) => {
            const st = statusOf(u);
            return (
              <Card
                key={u._id || i}
                icon="person"
                iconColor="#8e44ad"
                iconBg="transparent"
                title={`${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email}
                subtitle={`${u.email} · Last login: ${timeAgo(u.lastLogin)}`}
                right={
                  <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
                    <View style={[scr.toggleBtn, st.on ? scr.toggleOn : scr.toggleOff]}>
                      <Text style={[scr.toggleTxt, !st.on && { color: '#334155' }]}>{st.label}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => toggleAccount(u)}
                      activeOpacity={0.7}
                      style={{
                        marginTop: 8,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 6,
                        borderWidth: 1,
                        borderColor: u.isActive === false ? '#10b981' : '#cbd5e1',
                        backgroundColor: '#fff',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '600',
                          color: u.isActive === false ? '#10b981' : '#64748b',
                        }}
                      >
                        {u.isActive === false ? 'Enable' : 'Disable'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                }
              />
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 8. EMERGENCY HOTLINES (add, edit, on/off, delete)
// ════════════════════════════════════════════════════════════════════════════
export function AdminHotlines({ navigation }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState(null);
  const [editSaving, setEditSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await getAdminHotlines();
      setList(d.hotlines || []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!name.trim() || !number.trim()) return Alert.alert('Missing Fields', 'Name and number required.');
    try {
      setSaving(true);
      await createHotline({ name: name.trim(), number: number.trim(), description: description.trim() });
      setName(''); setNumber(''); setDescription('');
      await load();
    } catch {
      Alert.alert('Error', 'Could not add hotline.');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (h) => setEditing({
    _id: h._id,
    name: h.name || '',
    number: h.number || '',
    description: h.description || '',
  });

  const saveEdit = async () => {
    if (!editing.name.trim() || !editing.number.trim()) {
      return Alert.alert('Missing Fields', 'Name and number are required.');
    }
    try {
      setEditSaving(true);
      const clean = {
        name: editing.name.trim(),
        number: editing.number.trim(),
        description: editing.description.trim(),
      };
      await updateHotline(editing._id, clean);
      setList((p) => p.map((x) => (x._id === editing._id ? { ...x, ...clean } : x)));
      setEditing(null);
      Alert.alert('Saved', 'Hotline updated on the server.');
    } catch (e) {
      Alert.alert('Not Saved', e?.response?.data?.message || 'The server did not save this change. Try again.');
    } finally {
      setEditSaving(false);
    }
  };

  const remove = (h) =>
    Alert.alert('Delete Hotline', `Delete "${h.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteHotline(h._id);
            setList((p) => p.filter((x) => x._id !== h._id));
          } catch {
            Alert.alert('Error', 'Delete failed.');
          }
        },
      },
    ]);

  if (loading) {
    return (
      <View style={scr.root}>
        <Header title="Emergency Hotlines" onBack={() => goBackSafe(navigation)} />
        <View style={scr.center}><ActivityIndicator color="#e74c3c" /></View>
      </View>
    );
  }

  return (
    <View style={scr.root}>
      <Header title="Emergency Hotlines" onBack={() => goBackSafe(navigation)} />

      <View style={scr.formBox}>
        <Text style={scr.formTitle}>Add One-Tap Emergency Hotline</Text>
        <TextInput style={scr.input} placeholder="Name (e.g. Red Cross Cebu)" placeholderTextColor="#94a3b8" value={name} onChangeText={setName} />
        <TextInput style={scr.input} placeholder="Number (e.g. 143 or 911)" placeholderTextColor="#94a3b8" value={number} onChangeText={setNumber} keyboardType="phone-pad" />
        <TextInput style={scr.input} placeholder="Description (optional)" placeholderTextColor="#94a3b8" value={description} onChangeText={setDescription} />
        <TouchableOpacity style={scr.addBtn} onPress={add} disabled={saving} activeOpacity={0.85}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={scr.addBtnTxt}>Save Hotline</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={scr.pad}>
        {list.length === 0 ? (
          <Text style={scr.empty}>No hotlines configured yet.</Text>
        ) : (
          list.map((h, i) => (
            <Card
              key={h._id || i}
              icon="call"
              iconColor="#e74c3c"
              iconBg="#transparent"
              title={h.name}
              subtitle={`${h.number}${h.description ? ` · ${h.description}` : ''}`}
              right={
                <View style={scr.textBtns}>
                  <TouchableOpacity onPress={() => openEdit(h)} activeOpacity={0.6}>
                    <Text style={scr.actionTxt}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => remove(h)} activeOpacity={0.6}>
                    <Text style={scr.actionTxt}>Delete</Text>
                  </TouchableOpacity>
                </View>
              }
            />
          ))
        )}
      </ScrollView>

      <EditSheet
        visible={!!editing}
        title="Edit Hotline"
        saving={editSaving}
        onClose={() => setEditing(null)}
        onSave={saveEdit}
        onChange={(key, value) => setEditing((p) => ({ ...p, [key]: value }))}
        fields={[
          { key: 'name', label: 'Name', value: editing?.name || '', placeholder: 'e.g. Red Cross Cebu' },
          { key: 'number', label: 'Number', value: editing?.number || '', placeholder: 'e.g. 143', keyboardType: 'phone-pad' },
          { key: 'description', label: 'Description', value: editing?.description || '', placeholder: 'Optional' },
        ]}
      />
    </View>
  );
  return (
    <View style={scr.root}>
      <Header title="Emergency Hotlines" onBack={() => goBackSafe(navigation)} />

      <View style={scr.formBox}>
        <Text style={scr.formTitle}>Add One-Tap Emergency Hotline</Text>
        <TextInput style={scr.input} placeholder="Name (e.g. Red Cross Cebu)" placeholderTextColor="#94a3b8" value={name} onChangeText={setName} />
        <TextInput style={scr.input} placeholder="Number (e.g. 143 or 911)" placeholderTextColor="#94a3b8" value={number} onChangeText={setNumber} keyboardType="phone-pad" />
        <TextInput style={scr.input} placeholder="Description (optional)" placeholderTextColor="#94a3b8" value={description} onChangeText={setDescription} />
        <TouchableOpacity style={scr.addBtn} onPress={add} disabled={saving} activeOpacity={0.85}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={scr.addBtnTxt}>Save Hotline</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={scr.pad}>
        {list.length === 0 ? (
          <Text style={scr.empty}>No hotlines configured yet.</Text>
        ) : (
          list.map((h, i) => (
            <Card
              key={h._id || i}
              icon="call"
              iconColor="#e74c3c"
              iconBg="#fdecea"
              title={h.name}
              subtitle={`${h.number}${h.description ? ` · ${h.description}` : ''}`}
              right={
                <View style={scr.rowBtns}>
                  <TouchableOpacity
                    style={[scr.toggleBtn, h.isActive ? scr.toggleOn : scr.toggleOff]}
                    onPress={() => toggle(h)}
                    activeOpacity={0.8}
                  >
                    <Text style={scr.toggleTxt}>{h.isActive ? 'Active' : 'Off'}</Text>
                  </TouchableOpacity>
                  <View style={scr.textBtns}>
                    <TouchableOpacity onPress={() => openEdit(h)} activeOpacity={0.6}>
                      <Text style={scr.actionTxt}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => remove(h)} activeOpacity={0.6}>
                      <Text style={scr.actionTxt}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              }
            />
          ))
        )}
      </ScrollView>

      <EditSheet
        visible={!!editing}
        title="Edit Hotline"
        saving={editSaving}
        onClose={() => setEditing(null)}
        onSave={saveEdit}
        onChange={(key, value) => setEditing((p) => ({ ...p, [key]: value }))}
        fields={[
          { key: 'name', label: 'Name', value: editing?.name || '', placeholder: 'e.g. Red Cross Cebu' },
          { key: 'number', label: 'Number', value: editing?.number || '', placeholder: 'e.g. 143', keyboardType: 'phone-pad' },
          { key: 'description', label: 'Description', value: editing?.description || '', placeholder: 'Optional' },
        ]}
      />
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 9. SYSTEM SETTINGS
// ════════════════════════════════════════════════════════════════════════════
const TOGGLEABLE_SETTINGS = ['enable_chatbot', 'enable_first_aid_guides', 'maintenance_mode'];

export function AdminSettings({ navigation }) {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const d = await getSystemSettings();
      setSettings(d.settings || []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = (sItem) =>
    Alert.alert('Toggle Setting', sItem.settingKey, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Save',
        onPress: async () => {
          try {
            await updateSystemSetting(sItem.settingKey, { isEnabled: !sItem.isEnabled });
            setSettings((p) => p.map((x) => (x.settingKey === sItem.settingKey ? { ...x, isEnabled: !sItem.isEnabled } : x)));
          } catch {
            Alert.alert('Error', 'Could not update setting.');
          }
        },
      },
    ]);

  if (loading) {
    return (
      <View style={scr.root}>
        <Header title="System Settings" onBack={() => goBackSafe(navigation)} />
        <View style={scr.center}><ActivityIndicator color="#e74c3c" /></View>
      </View>
    );
  }

  // Only the three settings the admin manages are shown.
  const visible = settings.filter((s) => TOGGLEABLE_SETTINGS.includes(s.settingKey));

  return (
    <View style={scr.root}>
      <Header title="Global System Configurations" onBack={() => goBackSafe(navigation)} />
      <ScrollView contentContainerStyle={scr.pad}>
        <Text style={scr.note}>Enable or disable the chatbot, first aid guides, and maintenance mode</Text>
        {visible.length === 0 ? (
          <Text style={scr.empty}>No system settings defined yet.</Text>
        ) : (
          visible.map((sItem, i) => (
            <Card
              key={sItem._id || i}
              icon="settings"
              iconColor="#34495e"
              iconBg="transparent"
              title={sItem.settingKey}
              subtitle={sItem.description || 'Configuration parameter'}
              right={
                <TouchableOpacity
                  style={[scr.toggleBtn, sItem.isEnabled ? scr.toggleOn : scr.toggleOff]}
                  onPress={() => toggle(sItem)}
                  activeOpacity={0.8}
                >
                  <Text style={scr.toggleTxt}>{sItem.isEnabled ? 'Enabled' : 'Disabled'}</Text>
                </TouchableOpacity>
              }
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const scr = StyleSheet.create({
  actionTxt: { fontSize: 13, fontWeight: '700', color: '#4b5563' },
  root: { flex: 1, backgroundColor: '#f4f6f8' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  pad: { padding: 14 },
  empty: { textAlign: 'center', color: '#94a3b8', marginTop: 40, fontSize: 13.5, fontStyle: 'italic' },
  note: { fontSize: 11.5, color: '#64748b', marginBottom: 12, marginLeft: 2, fontWeight: '600' },

  // Reports filter buttons
  filterRow: { flexDirection: 'row', gap: 8 },
  filterBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff' },
  filterBtnOn: { borderColor: '#e74c3c' },
  filterTxt: { fontSize: 12.5, fontWeight: '700', color: '#64748b' },
  filterTxtOn: { color: '#e74c3c' },

  // Usage analytics row (icon has no background)
  usageRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14,
    padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0',
  },

  views: { fontSize: 12.5, fontWeight: '900', color: '#64748b' },

  // Text-only Edit / Delete buttons
  textBtns: { flexDirection: 'row', alignItems: 'center', gap: 14 },

  rowBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  editBtn: { width: 34, height: 34, borderRadius: 9, backgroundColor: '#e9f7ef', justifyContent: 'center', alignItems: 'center' },
  delBtn: { width: 34, height: 34, borderRadius: 9, backgroundColor: '#fdecea', justifyContent: 'center', alignItems: 'center' },

  toggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  toggleOn: { backgroundColor: '#27ae60' },
  toggleOff: { backgroundColor: '#cbd5e1' },
  toggleTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },

  formBox: { backgroundColor: '#fff', borderRadius: 16, padding: 16, margin: 14, borderWidth: 1, borderColor: '#e2e8f0', elevation: 1 },
  formTitle: { fontSize: 13.5, fontWeight: '800', color: '#1a1a2e', marginBottom: 10 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13.5, color: '#1e293b', backgroundColor: '#f8fafc', marginBottom: 10, textAlignVertical: 'top' },
  addBtn: { backgroundColor: '#0f172a', borderRadius: 10, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  addBtnTxt: { color: '#fff', fontWeight: '800', fontSize: 13.5 },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', padding: 18 },
  modalBox: { backgroundColor: '#fff', borderRadius: 18, padding: 18 },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#1a1a2e' },
  fieldLbl: { fontSize: 11.5, fontWeight: '700', color: '#475569', marginBottom: 6 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalBtn: { flex: 1, paddingVertical: 13, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modalBtnTxt: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
});