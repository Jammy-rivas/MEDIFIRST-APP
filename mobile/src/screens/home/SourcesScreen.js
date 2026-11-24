import React from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Linking, StatusBar, SafeAreaView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const SOURCES = [
  {
    category: 'CPR & Cardiac Arrest',
    items: [{ title: ' — How to Perform CPR on an Adult, Child, Baby', url: '' }],
  },
  {
    category: 'Choking',
    items: [{ title: ' — How to Help a Choking Victim', url: '' }],
  },
  {
    category: 'Burns & Wounds',
    items: [{ title: ' — How to Treat a Burn', url: '' }],
  },
  {
    category: 'Bleeding & Wounds',
    items: [{ title: ' — How to Stop a Cut from Bleeding', url: '' }],
  },
  {
    category: 'Fractures & Broken Bones',
    items: [{ title: ' — How to Treat a Broken Foot', url: '' }],
  },
  {
    category: 'Seizures',
    items: [{ title: ' — How to Help Someone Having a Seizure', url: '' }],
  },
  {
    category: 'Stroke',
    items: [{ title: ' — How to Recognize a Stroke', url: '' }],
  },
  {
    category: 'Heat Stroke',
    items: [{ title: 'Red Cross — Extreme Heat Safety', url: '' }],
  },
  {
    category: 'Poisoning',
    items: [{ title: ' — How to Treat Poisoning', url: '' }],
  },
  {
    category: 'Hospital & Emergency Locator',
    items: [
      { title: 'OpenStreetMap — Overpass API', url: 'https://overpass-api.de' },
      { title: 'OpenStreetMap Foundation', url: 'https://www.openstreetmap.org' },
    ],
  },
  {
    category: 'AI Assistant',
    items: [
      { title: 'Groq AI — ', url: 'https://console.groq.com' },
      { title: ' — Open Source LLM', url: '' },
    ],
  },
  {
    category: 'App Technology',
    items: [
      { title: 'React Native — Mobile Framework', url: 'https://reactnative.dev' },
      { title: 'Expo — Development Platform', url: 'https://expo.dev' },
      { title: 'Node.js + MongoDB — Backend', url: 'https://nodejs.org' },
    ],
  },
];

export default function SourcesScreen({ navigation }) {
  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor="#e74c3c" translucent={true} />

      <SafeAreaView edges={['top']} style={s.safeArea}>
        <View style={s.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity 
              onPress={() => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.navigate('Home');
                }
              }} 
              activeOpacity={0.7}
              style={{ marginRight: 12, padding: 2 }}
            >
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View>
              <Text style={s.headerTitle}>Sources & References</Text>
            </View>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent}>
        {SOURCES.map((section) => (
          <View key={section.category} style={s.section}>
            <View style={s.sectionHeader}>
              <Text style={s.sectionTitle}>{section.category}</Text>
            </View>
            {section.items.map((item, idx) => (
              <TouchableOpacity key={idx} style={s.sourceRow} onPress={() => Linking.openURL(item.url)} activeOpacity={0.75}>
                <View style={s.sourceRowLeft}>
                  <Ionicons name="link-outline" size={15} color="#888" />
                  <Text style={s.sourceTitle}>{item.title}</Text>
                </View>
                <Ionicons name="open-outline" size={14} color="#bbb" />
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f6f8',
  },
  safeArea: {
    backgroundColor: '#e74c3c',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#e74c3c',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 25 : 67,
    paddingBottom: 14,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: 0.2,

  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 18,
  },
  sectionHeader: {
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#555',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#eef0f2',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  sourceRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  sourceTitle: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
    flex: 1,
  },
});
