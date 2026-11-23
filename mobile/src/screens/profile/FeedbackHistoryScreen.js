import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, SafeAreaView, ActivityIndicator, StyleSheet, StatusBar, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { SectionHeader } from './ProfileContext';
import api from '../../api/axiosConfig';

export default function FeedbackHistoryScreen() {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [feedbacks, setFeedbacks] = useState([]);

  useEffect(() => {
    loadFeedbacks();
  }, []);

  const loadFeedbacks = async () => {
    try {
      setLoading(true);
      const res = await api.get('/user/reports');
      const list = res.data?.reports || (Array.isArray(res.data) ? res.data : []);
      setFeedbacks(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error('Failed to load feedbacks:', e);
      setFeedbacks([]);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'resolved': return '#27ae60';
      case 'reviewed':
      case 'in progress': return '#f39c12';
      case 'new':
      case 'pending': return '#3498db';
      default: return '#95a5a6';
    }
  };

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case 'resolved': return 'checkmark-circle';
      case 'reviewed':
      case 'in progress': return 'hourglass';
      case 'new':
      case 'pending': return 'time';
      default: return 'time';
    }
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#e74c3c' }}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <SectionHeader title="Submitted Feedback Status" icon="list" onBack={() => navigation.goBack()} />
      </SafeAreaView>

      <ScrollView style={s.scroll} contentContainerStyle={s.scrollPad} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color="#e74c3c" />
            <Text style={s.loadingTxt}>Loading feedback history...</Text>
          </View>
        ) : (!Array.isArray(feedbacks) || feedbacks.length === 0) ? (
          <View style={s.emptyState}>
            <View style={[s.emptyIconBox, { backgroundColor: '#fdecea' }]}>
              <Ionicons name="chatbox-ellipses-outline" size={40} color="#e74c3c" />
            </View>
            <Text style={s.emptyTitle}>No Feedback Yet</Text>
            <Text style={s.emptyDesc}>When you send feedback or report concerns, they will appear here with their status.</Text>
          </View>
        ) : (
          feedbacks.map((fb) => (
            <View key={fb._id} style={s.feedbackCard}>
              <View style={s.feedbackHeader}>
                <View style={s.typeIcon}>
                  <Ionicons 
                    name={fb.type === 'concern' ? 'alert-circle' : 'thumbs-up'} 
                    size={22} 
                    color={fb.type === 'concern' ? '#e74c3c' : '#27ae60'} 
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.feedbackSubject}>{fb.subject || 'No Subject'}</Text>
                  <Text style={s.feedbackDate}>{formatDate(fb.createdAt)}</Text>
                </View>
                <View style={s.statusBadge}>
                  <Ionicons name={getStatusIcon(fb.status)} size={12} color="#7f8c8d" />
                  <Text style={[s.statusTxt, { color: '#7f8c8d' }]}>
                    {fb.status || 'Pending'}
                  </Text>
                </View>
              </View>
              <Text style={s.feedbackMessage} numberOfLines={3}>{fb.message}</Text>
              {fb.adminResponse && (
                <View style={s.responseBox}>
                  <View style={s.responseHeader}>
                    <Ionicons name="chatbubbles" size={12} color="#2980b9" />
                    <Text style={s.responseLabel}>Admin Response</Text>
                  </View>
                  <Text style={s.responseTxt}>{fb.adminResponse}</Text>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root:            { flex: 1, backgroundColor: '#f5f6f8' },
  scroll:          { flex: 1 },
  scrollPad:       { padding: 14, paddingTop: 16, paddingBottom: 40 },
  center:          { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  loadingTxt:      { marginTop: 12, fontSize: 13, color: '#999' },
  emptyState:      { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 30 },
  emptyIconBox:    { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  emptyTitle:      { fontSize: 17, fontWeight: '700', color: '#1a1a2e', marginBottom: 8 },
  emptyDesc:       { fontSize: 13, color: '#999', textAlign: 'center', lineHeight: 20 },
  feedbackCard:    { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6 },
  feedbackHeader:  { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  typeIcon:        { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  feedbackSubject: { fontSize: 15, fontWeight: '700', color: '#1a1a2e', marginBottom: 2 },
  feedbackDate:    { fontSize: 11, color: '#999' },
  statusBadge:     { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  statusTxt:       { fontSize: 11, fontWeight: '700' },
  feedbackMessage: { fontSize: 13, color: '#666', lineHeight: 19, marginBottom: 4 },
  responseBox:     { marginTop: 12, backgroundColor: '#f8f9fa', borderRadius: 12, padding: 12, borderLeftWidth: 3, borderLeftColor: '#2980b9' },
  responseHeader:  { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  responseLabel:   { fontSize: 11, fontWeight: '700', color: '#2980b9' },
  responseTxt:     { fontSize: 12, color: '#555', lineHeight: 18 },
});
