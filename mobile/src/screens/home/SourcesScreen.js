
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Alert,
  StatusBar,
  SafeAreaView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const SOURCES = [
  {
    category: 'CPR & Cardiac Arrest',
    items: [
      {
        title: 'How to Perform CPR on an Adult, Child, Baby',
        url: 'https://www.globalfirstaidcentre.org/cardiopulmonary-resuscitation/',
      },
    ],
  },
  {
    category: 'Choking',
    items: [
      {
        title: 'How to Help a Choking Victim',
        url: 'https://www.globalfirstaidcentre.org/foreign-body-airway-obstruction/',
      },
    ],
  },
  {
    category: 'Burns & Wounds',
    items: [
      {
        title: 'How to Treat a Burn',
        url: 'https://www.globalfirstaidcentre.org/burns/',
      },
    ],
  },
  {
    category: 'Bleeding & Wounds',
    items: [
      {
        title: 'How to Stop a Cut from Bleeding',
        url: 'https://www.globalfirstaidcentre.org/severe-bleeding/',
      },
    ],
  },
  {
    category: 'Fractures & Broken Bones',
    items: [
      {
        title: 'How to Treat a Broken Foot',
        url: 'https://www.globalfirstaidcentre.org/fractures-sprains-and-strains/',
      },
    ],
  },
  {
    category: 'Seizures',
    items: [
      {
        title: 'How to Help Someone Having a Seizure',
        url: 'https://www.globalfirstaidcentre.org/seizures/',
      },
    ],
  },
  {
    category: 'Stroke',
    items: [
      {
        title: 'How to Recognize a Stroke',
        url: 'https://www.globalfirstaidcentre.org/stroke/',
      },
    ],
  },
];

export default function SourcesScreen({ navigation }) {
  const handleOpenLink = async (url) => {
    if (!url) return;

    try {
      const supported = await Linking.canOpenURL(url);

      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert(
          'Unable to Open Link',
          'No browser is available to open this reference link.'
        );
      }
    } catch (error) {
      Alert.alert(
        'Error',
        'Could not open the reference link. Please try again.'
      );
    }
  };

  return (
    <View style={s.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="#e74c3c"
        translucent={true}
      />

      <SafeAreaView style={s.safeArea}>
        <View style={s.header}>
          <View style={s.headerLeft}>
            <TouchableOpacity
              onPress={() => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.navigate('Home');
                }
              }}
              activeOpacity={0.7}
              style={s.backButton}
            >
              <Ionicons
                name="chevron-back"
                size={24}
                color="#fff"
              />
            </TouchableOpacity>

            <Text style={s.headerTitle}>
              Sources & References
            </Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.scrollContent}
      >

        {/* ABOUT REFERENCES CARD */}
        <View style={s.infoCard}>
          <View style={s.infoHeader}>
            <Ionicons
              name="book-outline"
              size={21}
              color="#e74c3c"
            />

            <Text style={s.infoTitle}>
              About These References
            </Text>
          </View>

          <Text style={s.infoDescription}>
            The first-aid instructional guides in MediFirst are
            based on resources from the Global First Aid Reference
            Centre (GFARC), an IFRC Centre of Excellence. These
            references provide information about recommended
            first-aid procedures for different emergency situations.
          </Text>

          <Text style={s.infoDisclaimer}>
            These materials are intended for educational purposes
            and do not replace professional medical care or
            certified first-aid training.
          </Text>
        </View>

        {/* SOURCE CATEGORIES */}
        {SOURCES.map((section) => (
          <View
            key={section.category}
            style={s.section}
          >
            <View style={s.sectionHeader}>
              <Text style={s.sectionTitle}>
                {section.category}
              </Text>
            </View>

            {(section.items || []).map((item, idx) => (
              <TouchableOpacity
                key={`${section.category}-${idx}`}
                style={s.sourceRow}
                onPress={() => handleOpenLink(item.url)}
                activeOpacity={0.75}
              >
                <Text style={s.sourceTitle}>
                  {item.title}
                </Text>

                <Ionicons
                  name="open-outline"
                  size={18}
                  color="#e74c3c"
                />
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
    paddingTop:
      Platform.OS === 'android'
        ? (StatusBar.currentHeight || 0) + 25
        : 67,
    paddingBottom: 14,
  },

  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  backButton: {
    marginRight: 12,
    padding: 2,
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

  /* ABOUT REFERENCES CARD */
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: '#eef0f2',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },

  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },

  infoTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#333',
  },

  infoDescription: {
    fontSize: 13,
    color: '#555',
    lineHeight: 20,
    textAlign: 'justify',
  },

  infoDisclaimer: {
    fontSize: 11,
    color: '#888',
    lineHeight: 17,
    marginTop: 10,
    fontStyle: 'italic',
  },

  /* SOURCE CATEGORIES */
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
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
    gap: 10,
  },

  sourceTitle: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
    flex: 1,
  },
});
