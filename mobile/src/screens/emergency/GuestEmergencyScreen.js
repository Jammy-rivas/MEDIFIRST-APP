import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView, StatusBar, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GuestEmergencyCenter from '../../components/GuestEmergencyCenter';

const RED = '#e74c3c';

export default function GuestEmergencyScreen({ navigation }) {
  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Home');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={RED} />

      {/* Same header padding as the Emergency Center tab */}
      <SafeAreaView style={styles.appHeader}>
        {Platform.OS === 'android' && <View style={{ height: StatusBar.currentHeight || 0 }} />}
        <View style={styles.hdrInner}>
          <TouchableOpacity onPress={goBack} hitSlop={10} activeOpacity={0.7}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.hdrTextWrap}>
            <Text style={styles.hdrTitle}>Emergency Center</Text>
            <Text style={styles.hdrSub}>Critical services & guidance</Text>
          </View>
          <View style={{ width: 24 }} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <GuestEmergencyCenter />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f6f8' },
  appHeader: {
    backgroundColor: RED,
    elevation: 6,
    shadowColor: '#c0392b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  hdrInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 24,
  },
  hdrTextWrap: { flex: 1, margin: 7, },
  hdrTitle: { fontSize: 18, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  hdrSub: { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 1, fontStyle: 'italic' },
});