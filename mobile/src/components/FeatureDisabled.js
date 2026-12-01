import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Shown instead of a feature when the admin has turned it off.
export default function FeatureDisabled({ title, navigation }) {
  const insets = useSafeAreaInsets();

  const goBack = () => {
    if (navigation?.canGoBack?.()) navigation.goBack();
    else navigation?.navigate?.('Home');
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#e74c3c" />

      {/* The red header starts at the top of the screen and its content sits below the status bar */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={goBack}
            style={styles.backBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={26} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
          <View style={styles.backBtn} />
        </View>
      </View>

      <View style={styles.body}>
        <Ionicons name="construct-outline" size={48} color="#94a3b8" />
        <Text style={styles.title}>{title} is turned off</Text>
        <Text style={styles.sub}>
          The administrator has disabled this feature for now. Please try again later.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f5f6f8' },
  header: { backgroundColor: '#e74c3c', paddingBottom: 12, paddingHorizontal: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: '#fff', fontSize: 17, fontWeight: '800' },
  body: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  title: { marginTop: 12, fontSize: 16, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  sub: { marginTop: 6, fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 19 },
});