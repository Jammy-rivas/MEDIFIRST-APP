import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, TextInput,
  StatusBar, Platform, SafeAreaView, Modal, Linking, ScrollView, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { getAllGuides } from '../../api/firstAidApi';

// Guides from the server are saved here so they work with no internet.
const SERVER_CACHE_KEY = 'medifirst_server_guides_cache';

const RED = '#e74c3c';
const BORDER = '#e2e8f0';
const TEXT = '#2e261a';
const MUTED = '#7a7a7a';

// Category IDs the app uses. Older names map to these.
const normalizeCategory = (c = '') => {
  const v = String(c).toLowerCase().trim();
  if (v === 'seizure') return 'seizures';
  if (v === 'heat_stroke') return 'heatstroke';
  return v;
};

const CATEGORY_LABELS = {
  cpr: 'CPR',
  choking: 'Choking',
  burns: 'Burns',
  bleeding: 'Bleeding',
  fractures: 'Fractures',
  seizures: 'Seizure',
  stroke: 'Stroke',
  heatstroke: 'Heat Stroke',
  poisoning: 'Poisoning',
  'allergic-reaction': 'Allergy',
  general: 'General',
};

const CATEGORY_ICONS = {
  cpr: 'heart',
  choking: 'warning',
  burns: 'flame',
  bleeding: 'bandage',
  fractures: 'body',
  seizures: 'pulse',
  stroke: 'medkit',
  heatstroke: 'thermometer',
  poisoning: 'skull',
  'allergic-reaction': 'alert-circle',
  general: 'medkit',
};

const DEFAULT_ICON = 'medical';

const labelFor = (id) =>
  CATEGORY_LABELS[id] ||
  String(id || '').replace(/[-_]/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());

const SOURCES = [
  {
    category: 'CPR & Cardiac Arrest',
    items: [{ title: 'WikiHow — How to Perform CPR on an Adult, Child, Baby', url: 'https://www.wikihow.com/Perform-CPR' }],
  },
  {
    category: 'Choking',
    items: [{ title: 'WikiHow — How to Help a Choking Victim', url: 'https://www.wikihow.com/Help-a-Choking-Victim' }],
  },
  {
    category: 'Burns & Wounds',
    items: [{ title: 'WikiHow — How to Treat a Burn', url: 'https://www.wikihow.com/Treat-a-Burn' }],
  },
  {
    category: 'Bleeding & Wounds',
    items: [{ title: 'WikiHow — How to Stop a Cut from Bleeding', url: 'https://www.wikihow.com/Stop-Bleeding' }],
  },
  {
    category: 'Fractures & Broken Bones',
    items: [{ title: 'WikiHow — How to Treat a Broken Foot', url: 'https://www.wikihow.com/Treat-a-Foot-Fracture' }],
  },
  {
    category: 'Seizure',
    items: [{ title: 'WikiHow — How to Help Someone Having a Seizure', url: 'https://www.wikihow.com/Stop-a-Seizure' }],
  },
  {
    category: 'Stroke',
    items: [{ title: 'WikiHow — How to Recognize a Stroke', url: 'https://www.wikihow.com/Identify-if-Someone-Had-a-Stroke' }],
  },
  {
    category: 'Heat Stroke',
    items: [{ title: 'WikiHow — How to Treat Heat Stroke', url: 'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/extreme-heat-safety/heat-check.html' }],
  },
  {
    category: 'Poisoning',
    items: [{ title: 'WikiHow — How to Treat Poisoning', url: 'https://www.wikihow.com/Treat-Poisoning' }],
  },
];

function InfoModal({ visible, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={infoStyles.container}>
        <View style={infoStyles.header}>
          <View>
            <Text style={infoStyles.headerTitle}>Sources & References</Text>
            <Text style={infoStyles.headerSub}>First Aid Guides</Text>
          </View>
          <TouchableOpacity style={infoStyles.closeBtn} onPress={onClose} activeOpacity={0.8}>
            <Ionicons name="close" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={infoStyles.disclaimer}>
          <Ionicons name="warning" size={14} color="#856404" />
          <Text style={infoStyles.disclaimerText}>General first aid guidance only. Always consult a medical professional or emergency services for life-threatening situations.</Text>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {SOURCES.map((section) => (
            <View key={section.category} style={infoStyles.section}>
              <View style={infoStyles.sectionHeader}>
                <Text style={infoStyles.sectionTitle}>{section.category}</Text>
              </View>
              {section.items.map((item, idx) => (
                <TouchableOpacity key={idx} style={infoStyles.sourceRow} onPress={() => Linking.openURL(item.url)} activeOpacity={0.75}>
                  <View style={infoStyles.sourceRowLeft}>
                    <Ionicons name="link-outline" size={15} color="#888" />
                    <Text style={infoStyles.sourceTitle}>{item.title}</Text>
                  </View>
                  <Ionicons name="open-outline" size={14} color="#bbb" />
                </TouchableOpacity>
              ))}
            </View>
          ))}
          <View style={infoStyles.appInfo}>
            <Text style={infoStyles.appInfoTitle}>First Aid Guide Reference</Text>
            <Text style={infoStyles.appInfoText}>Quick step-by-step instructions for emergency preparedness</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export const CPR_MODES = {
  adult: {
    label: 'Adult', icon: 'person', color: '#e74c3c', bg: '#fdecea',
    ageNote: 'Ages 8 and older',
    details: ['Use 2 hands', 'Push 2 inches deep', '30 compressions : 2 breaths'],
    steps: [
      { stepNumber: 1, title: 'Check the Scene', description: 'Make sure the scene is safe for you and the victim. Look for hazards before approaching.', image: require('../../../assets/guides/cpr/step1cpr.jpg') },
      { stepNumber: 2, title: 'Check for Unresponsiveness', description: 'Check for breathing and pulse at the carotid artery next to the windpipe just below the jaw.', image: require('../../../assets/guides/cpr/cpr1.jpg') },
      { stepNumber: 3, title: 'Call Emergency Services', description: 'Call 911 or the local emergency number immediately, or ask someone nearby to call.', image: require('../../../assets/guides/cpr/cpr2.jpg') },
      { stepNumber: 4, title: 'Keep the Victim on Their Back', description: 'Ensure the victim is lying flat on their back on a firm, flat surface to allow effective compressions.', image: require('../../../assets/guides/cpr/cpr3.jpg') },
      { stepNumber: 5, title: 'Give 30 Chest Compressions', description: 'Push hard and fast in the center of the chest with 2 hands. Give 30 compressions at 100–120 per minute, at least 2 inches deep.', image: require('../../../assets/guides/cpr/cpr4.jpg') },
      { stepNumber: 6, title: 'Open the Airway', description: 'Tilt the victim\'s head back slightly and lift the chin to open the airway.', image: require('../../../assets/guides/cpr/3cpr.jpg') },
      { stepNumber: 7, title: 'Give 2 Rescue Breaths', description: 'Pinch the nose, seal your mouth over theirs, and give 2 slow breaths — each about 1 second long. Watch for chest rise.', image: require('../../../assets/guides/cpr/4cpr.jpg') },
      { stepNumber: 8, title: 'Start with 2 Rescue Breaths', description: 'After giving 30 chest compressions, give 2 rescue breaths by covering the victim\'s mouth with yours and blowing gently into it.', image: require('../../../assets/guides/cpr/5cpr.jpg') },
      { stepNumber: 9, title: 'Repeat Cycles as Needed', description: 'Continue the cycle of 30 compressions and 2 breaths until emergency help arrives or the victim shows signs of life.', image: require('../../../assets/guides/cpr/6cpr.jpg') },
    ],
  },
  child: {
    label: 'Child', icon: 'body', color: '#e74c3c', bg: '#fdecea',
    ageNote: 'Ages 1 – 7',
    details: ['Use 1 or 2 hands', 'Push 2 inches deep', '30 compressions : 2 breaths'],
    steps: [
      { stepNumber: 1, title: 'Check the Scene', description: 'Make sure the scene is safe. Look for hazards before approaching the child.', image: require('../../../assets/guides/cpr/step1cpr.jpg') },
      { stepNumber: 2, title: 'Check for Unresponsiveness', description: 'Tap the child\'s shoulder and call their name loudly. If no response, check for breathing and pulse.', image: require('../../../assets/guides/cpr/cpr1.jpg') },
      { stepNumber: 3, title: 'Call Emergency Services', description: 'Call 911 immediately, or send someone else to call so you can stay with the child.', image: require('../../../assets/guides/cpr/cpr2.jpg') },
      { stepNumber: 4, title: 'Lay Child on Their Back', description: 'Place the child flat on their back on a firm surface. Tilt their head back gently to open the airway.', image: require('../../../assets/guides/cpr/cpr3.jpg') },
      { stepNumber: 5, title: 'Give 30 Chest Compressions', description: 'Use 1 or 2 hands on the center of the chest. Push down about 2 inches at 100–120 compressions per minute.', image: require('../../../assets/guides/cpr/cpr4.jpg') },
      { stepNumber: 6, title: 'Follow the Same CPR Steps', description: 'Follow the same initial procedures as adult CPR — open airway, give rescue breaths, repeat cycles.', image: require('../../../assets/guides/cpr/2cpr.jpg') },
      { stepNumber: 7, title: 'Open the Airway', description: 'Tilt the victim\'s head back slightly and lift the chin to open the airway.', image: require('../../../assets/guides/cpr/3cpr.jpg') },
      { stepNumber: 8, title: 'Give 2 Rescue Breaths', description: 'Pinch the nose, cover the child\'s mouth with yours, and give 2 gentle breaths. Watch for chest rise.', image: require('../../../assets/guides/cpr/5cpr.jpg') },
      { stepNumber: 9, title: 'Repeat Cycles as Needed', description: 'Continue 30 compressions and 2 breaths until help arrives or the child shows signs of life.', image: require('../../../assets/guides/cpr/6cpr.jpg') },
    ],
  },
  baby: {
    label: 'Baby / Infant', icon: 'happy', color: '#e74c3c', bg: '#fdecea',
    ageNote: 'Under 1 year old',
    details: ['Use 2 fingers only', 'Push 1.5 inches deep', '30 compressions : 2 breaths'],
    steps: [
      { stepNumber: 1, title: 'CPR for Infants', description: 'For infants under 1 year old, use two fingers for chest compressions and cover the infant\'s mouth and nose with your mouth for rescue breaths.', image: require('../../../assets/guides/cpr/7cpr.jpg') },
      { stepNumber: 2, title: 'Position the Baby Between Your Forearms', description: 'Position the infant on their back between your forearms, with the infant\'s head slightly lower than their chest.', image: require('../../../assets/guides/cpr/8cpr.jpg') },
      { stepNumber: 3, title: 'Deliver Back Blows if Choking', description: 'If the infant is choking, deliver five sharp back blows between their shoulder blades with the heel of your hand.', image: require('../../../assets/guides/cpr/9cpr.jpg') },
      { stepNumber: 4, title: 'Place the Baby on Their Back', description: 'Ensure the infant is lying flat on their back to maintain an open airway.', image: require('../../../assets/guides/cpr/10cpr.jpg') },
      { stepNumber: 5, title: 'Position Your Fingers on the Chest', description: 'Place 2 fingers in the center of the baby\'s chest, just below the nipple line.', image: require('../../../assets/guides/cpr/11cpr.jpg') },
      { stepNumber: 6, title: 'Gently Compress the Chest', description: 'Compress the chest about 1.5 inches at a rate of 100–120 compressions per minute. Be gentle but firm.', image: require('../../../assets/guides/cpr/12cpr.jpg') },
      { stepNumber: 7, title: 'Cover the Baby\'s Nose and Mouth', description: 'Cover the baby\'s nose and mouth with your mouth and give two quick, gentle breaths — just enough to see the chest rise.', image: require('../../../assets/guides/cpr/13cpr.jpg') },
      { stepNumber: 8, title: 'Repeat the Cycle as Needed', description: 'Continue the cycle of compressions and breaths until emergency help arrives or the victim shows signs of life.', image: require('../../../assets/guides/cpr/14cpr.jpg') },
    ],
  },
};

const LOCAL_GUIDES = [
  {
    _id: 'local_cpr',
    title: 'CPR (Cardiopulmonary Resuscitation)',
    description: 'CPR is a lifesaving technique useful in emergencies where someone\'s breathing or heartbeat has stopped.',
    category: 'cpr', severity: 'critical', isOfflineAvailable: true,
    hasCprModes: true, cprModes: CPR_MODES,
    warnings: ['Do not stop CPR unless emergency services take over', 'Compressions may break ribs — this is normal and acceptable', 'Do not give rescue breaths if untrained — hands-only CPR is acceptable'],
    whenToCallEmergency: ['Person is unresponsive', 'Person is not breathing normally', 'Person has no pulse'],
  },
  {
    _id: 'local_choking',
    title: 'Choking — Heimlich Maneuver',
    description: 'Choking occurs when a foreign object blocks the throat or windpipe. Quick action is critical.',
    category: 'choking', severity: 'critical', isOfflineAvailable: true,
    steps: [
      { stepNumber: 1, title: 'Assess the situation', description: 'Determine if the person is truly choking and needs immediate help.', image: require('../../../assets/guides/choking/1.jpg') },
      { stepNumber: 2, title: 'Ask the person, "Are you choking?"', description: 'If they can speak, encourage them to cough. If they cannot speak, they are likely choking.', image: require('../../../assets/guides/choking/2.jpg') },
      { stepNumber: 3, title: 'Administer first-aid', description: 'If the person is choking, administer first-aid as appropriate.', image: require('../../../assets/guides/choking/3.jpg') },
      { stepNumber: 4, title: 'Give Back Blows', description: 'If the person is choking, give back blows as appropriate.', image: require('../../../assets/guides/choking/4.jpg') },
      { stepNumber: 5, title: 'Administer abdominal thrusts', description: 'If the person is choking, administer abdominal thrusts as appropriate.', image: require('../../../assets/guides/choking/5.jpg') },
      { stepNumber: 6, title: 'Modify the Heimlich maneuver', description: 'Adjust the Heimlich maneuver based on the person\'s size and condition.', image: require('../../../assets/guides/choking/6.jpg') },
      { stepNumber: 7, title: 'Make sure the object is completely gone', description: 'Ensure the object is completely dislodged before proceeding.', image: require('../../../assets/guides/choking/7.jpg') },
      { stepNumber: 8, title: 'Check to see if normal breathing has returned.', description: 'If the person is choking, check to see if normal breathing has returned.', image: require('../../../assets/guides/choking/8.jpg') },
      { stepNumber: 9, title: 'Administer help if the person falls unconscious', description: 'If the person falls unconscious, administer help as appropriate.', image: require('../../../assets/guides/choking/9.jpg') },
      { stepNumber: 10, title: 'Consult a physician', description: 'Consult a physician if the person continues to have difficulty breathing or if you have any concerns about their condition.', image: require('../../../assets/guides/choking/10.jpg') },
    ],
    warnings: ['Never do blind finger sweeps in the mouth', 'For pregnant women or obese individuals, use chest thrusts instead', 'Do not slap a choking person on the back while upright — bend them forward first'],
    whenToCallEmergency: ['Person cannot breathe, speak, or cough', 'Person loses consciousness', 'Object cannot be dislodged after several attempts'],
  },
  {
    _id: 'local_burns',
    title: 'Burns — First Aid Treatment',
    description: 'Burns are injuries caused by heat, chemicals, electricity, or radiation. Proper treatment prevents infection.',
    category: 'burns', severity: 'high', isOfflineAvailable: true,
    steps: [
      { stepNumber: 1, title: 'Ensure Safety', description: 'Remove the person from the source of the burn. For chemical burns, remove contaminated clothing carefully.', image: require('../../../assets/guides/burns/burns1.jpg') },
      { stepNumber: 2, title: 'Cool the Burn', description: 'Apply a cool, moist towel over the burned area. Do not use ice or cold water — this can cause hypothermia.', image: require('../../../assets/guides/burns/burns2.jpg') },
      { stepNumber: 3, title: 'Remove Chemical Irritants', description: 'If caused by chemicals, run the area under cool water. Do not attempt home remedies on a chemical burn.', image: require('../../../assets/guides/burns/burns3.jpg') },
      { stepNumber: 4, title: 'Elevate the Burn', description: 'Elevate the burned area above heart level if possible. Cover with clean, non-fluffy material like plastic wrap.', image: require('../../../assets/guides/burns/burns4.jpg') },
      { stepNumber: 5, title: 'Watch for Shock', description: 'Watch for weak pulse, low blood pressure, clammy skin, disorientation. Get medical attention immediately.', image: require('../../../assets/guides/burns/burns5.jpg') },
    ],
    warnings: ['Never use butter, toothpaste, or ice on burns', 'Do not remove clothing stuck to the burn', 'Do not use fluffy cotton material to cover burns'],
    whenToCallEmergency: ['Burn is larger than 3 inches', 'Burn involves face, hands, feet, or genitals', 'Burn is deep, white, or charred (3rd degree)', 'Chemical or electrical burn'],
  },
  {
    _id: 'local_bleeding',
    title: 'Severe Bleeding — Wound Care',
    description: 'Uncontrolled bleeding can be life-threatening. Acting quickly to control blood loss is essential.',
    category: 'bleeding', severity: 'critical', isOfflineAvailable: true,
    steps: [
      { stepNumber: 1, title: 'Rinse the Cut with Water', description: 'Running water will both clean the wound and help stop the bleeding. Run cool water over the cut to constrict blood vessels.', image: require('../../../assets/guides/bleeding/bleeding1.jpg') },
      { stepNumber: 2, title: 'Apply Pressure', description: 'After cleaning, apply pressure with a clean cloth or gauze. Hold for several minutes without removing.', image: require('../../../assets/guides/bleeding/bleeding2.jpg') },
      { stepNumber: 3, title: 'Try a Styptic Pencil', description: 'Rub the pencil over the skin. The mineral astringents will stop bleeding. It may sting briefly.', image: require('../../../assets/guides/bleeding/bleeding3.jpg') },
      { stepNumber: 4, title: 'Add Petroleum Jelly', description: 'Apply a small smear of petroleum jelly to minor cuts to block blood flow and allow clotting.', image: require('../../../assets/guides/bleeding/bleeding4.jpg') },
      { stepNumber: 5, title: 'Apply Antiperspirant', description: 'Aluminum chloride in deodorant works as an astringent to stop blood flow.', image: require('../../../assets/guides/bleeding/bleeding5.jpg') },
      { stepNumber: 6, title: 'Dab on Listerine', description: 'Listerine can disinfect your cut and help stop blood flow.', image: require('../../../assets/guides/bleeding/bleeding6.jpg') },
      { stepNumber: 7, title: 'Use an Alum Block', description: 'Alum blocks are a traditional remedy for stopping bleeding.', image: require('../../../assets/guides/bleeding/bleeding7.jpg') },
      { stepNumber: 8, title: 'Apply White Vinegar', description: 'The astringent properties of vinegar disinfect and clot small cuts.', image: require('../../../assets/guides/bleeding/bleeding8.jpg') },
      { stepNumber: 9, title: 'Try Witch Hazel', description: 'Witch hazel acts as a natural astringent great for clotting small cuts.', image: require('../../../assets/guides/bleeding/bleeding9.jpg') },
      { stepNumber: 10, title: 'Use Cornstarch', description: 'Sprinkle cornstarch onto the cut. Lightly press the powder to expedite clotting, then rinse off.', image: require('../../../assets/guides/bleeding/bleeding10.jpg') },
      { stepNumber: 11, title: 'Last Resort: Spiderweb', description: 'Spiderwebs have been used historically to stop bleeding. Gently place over the cut and apply pressure.', image: require('../../../assets/guides/bleeding/bleeding11.jpg') },
    ],
    warnings: ['Do not remove objects embedded in wounds', 'Do not remove a tourniquet once applied', 'Watch for signs of shock: pale skin, rapid breathing, confusion'],
    whenToCallEmergency: ['Bleeding does not stop after 10 minutes of pressure', 'Blood is spurting from the wound', 'Person shows signs of shock', 'Wound is deep or has embedded object'],
  },
  {
    _id: 'local_fractures',
    title: 'Fractures — Bone Injury Care',
    description: 'A fracture is a broken bone. Proper immobilization prevents further injury until medical help arrives.',
    category: 'fractures', severity: 'high', isOfflineAvailable: true,
    steps: [
      { stepNumber: 1, title: 'Recognize the symptoms of a fracture in your foot.', description: 'Look for signs like severe pain, swelling, deformity, inability to bear weight, or visible bone.', image: require('../../../assets/guides/fractures/fracture1.jpg') },
      { stepNumber: 2, title: 'Foot fracture symptoms', description: 'Other symptoms include bruising, numbness, and inability to move the toes.', image: require('../../../assets/guides/fractures/fracture2.jpg') },
      { stepNumber: 3, title: 'Take some acetaminophen', description: 'Take over-the-counter pain medication like acetaminophen to manage pain.', image: require('../../../assets/guides/fractures/fracture3.jpg') },
      { stepNumber: 4, title: 'Go see your personal physician', description: 'See a doctor for proper diagnosis and treatment.', image: require('../../../assets/guides/fractures/fracture4.jpg') },
      { stepNumber: 5, title: 'Method 2', description: 'Keep the person calm and still until help arrives.', image: require('../../../assets/guides/fractures/fracture5.jpg') },
      { stepNumber: 6, title: 'Assess the fracture', description: 'Determine if the fracture is open (bone visible through skin) or closed (skin intact).', image: require('../../../assets/guides/fractures/fracture6.jpg') },
      { stepNumber: 7, title: 'Stop any bleeding and immobilize the fracture', description: 'Apply direct pressure to stop bleeding and immobilize the area with a splint or sling.', image: require('../../../assets/guides/fractures/fracture7.jpg') },
      { stepNumber: 8, title: 'Head to the emergency room', description: 'Get the person to a hospital or call emergency services for further evaluation and treatment.', image: require('../../../assets/guides/fractures/fracture8.jpg') },
      { stepNumber: 9, title: 'Get your foot X-rayed.', description: 'Get an X-ray to assess the extent of the fracture.', image: require('../../../assets/guides/fractures/fracture9.jpg') },
      { stepNumber: 10, title: 'Follow the treatment plan', description: 'Follow the prescribed treatment plan and attend all follow-up appointments.', image: require('../../../assets/guides/fractures/fracture10.jpg') },
    ],
    warnings: ['Never try to straighten a broken bone', 'Do not move a person with suspected spinal injury', 'Open fractures are medical emergencies'],
    whenToCallEmergency: ['Suspected spinal, neck, or head injury', 'Bone is visible through skin', 'Limb is numb, cold, or bluish below fracture', 'Person is unconscious'],
  },
  {
    _id: 'local_heatstroke',
    title: 'Heat Stroke — Emergency Response',
    description: 'Heat stroke is a serious condition that occurs when the body overheats and cannot cool itself properly.',
    category: 'heat_stroke', severity: 'high', isOfflineAvailable: true,
    steps: [
      { stepNumber: 1, title: 'Stay in the shade', description: 'Move the person to a shaded area and help them rest.', image: require('../../../assets/guides/heat_stroke/hs1.jpg') },
      { stepNumber: 2, title: 'Find a cool indoor space', description: 'If your home gets too hot, move the person to a cooler indoor space.', image: require('../../../assets/guides/heat_stroke/hs2.jpg') },
      { stepNumber: 3, title: 'Stock up on emergency supplies', description: 'Keep emergency supplies like water, ice packs, and a fan nearby.', image: require('../../../assets/guides/heat_stroke/hs3.jpg') },
      { stepNumber: 4, title: 'Plan ahead for medical care', description: 'Identify nearby medical facilities and keep emergency contact information handy.', image: require('../../../assets/guides/heat_stroke/hs4.jpg') },
      { stepNumber: 5, title: 'Call emergency services if needed', description: 'If the person is unconscious, confused, or has a high body temperature, call 911 immediately.', image: require('../../../assets/guides/heat_stroke/hs5.jpg') },
    ],
    warnings: ['Never put anything in the mouth of a person having a heat stroke', 'Do not give water or food until fully conscious', 'Never leave the person alone during or right after a heat stroke'],
    whenToCallEmergency: ['Body temperature is over 104°F (40°C)', 'Person is unconscious or confused', 'Person has a heat stroke or difficulty breathing', 'Person is pregnant or diabetic'],
  },
  {
    _id: 'local_seizure',
    title: 'Seizure — Emergency Response',
    description: 'A seizure is a sudden electrical disturbance in the brain. Knowing how to respond safely can prevent injury.',
    category: 'seizure', severity: 'high', isOfflineAvailable: true,
    steps: [
      { stepNumber: 1, title: 'Protecting the Person from Harm', description: 'Protect the person from injury during the seizure. Remove nearby hard or sharp objects.', image: require('../../../assets/guides/seizures/seizure1.jpg') },
      { stepNumber: 2, title: 'Reduce the risk of injury by checking the area', description: 'Clear the area of any hard or sharp objects that could cause injury.', image: require('../../../assets/guides/seizures/seizure2.jpg') },
      { stepNumber: 3, title: 'Place something soft under the person\'s head.', description: 'Place a folded towel, jacket, or pillow under the person\'s head to protect it.', image: require('../../../assets/guides/seizures/seizure3.jpg') },
      { stepNumber: 4, title: 'Stay clear of the person', description: 'Do not touch the person during the seizure. Stay nearby to monitor and assist if needed.', image: require('../../../assets/guides/seizures/seizure4.jpg') },
      { stepNumber: 5, title: 'Time the Seizure', description: 'Note when the seizure starts and ends. More than 5 minutes is a medical emergency.', image: require('../../../assets/guides/seizures/seizure5.jpg') },
      { stepNumber: 6, title: 'Method 2 Calling Emergency Services', description: 'If the seizure lasts more than 5 minutes, call 911 immediately.', image: require('../../../assets/guides/seizures/seizure6.jpg') },
      { stepNumber: 7, title: 'Call emergency services if the seizure lasts more than 5 minutes.', description: 'If the seizure lasts more than 5 minutes, call 911 immediately.', image: require('../../../assets/guides/seizures/seizure7.jpg') },
    ],
    warnings: ['Never put anything in the mouth of a person having a seizure', 'Do not give water or food until fully conscious', 'Never leave the person alone during or right after a seizure'],
    whenToCallEmergency: ['Seizure lasts more than 5 minutes', 'Person does not regain consciousness', 'Person is injured during the seizure', 'It is a first seizure', 'Person is pregnant or diabetic'],
  },
  {
    _id: 'local_stroke',
    title: 'Stroke — Emergency Care',
    description: 'A stroke occurs when blood flow to part of the brain is interrupted or reduced.',
    category: 'stroke', severity: 'critical', isOfflineAvailable: true,
    steps: [
      { stepNumber: 1, title: 'Understand the difference between a stroke and a mini-stroke', description: 'Mini-strokes, also called transient ischemic attacks, occur when your brain gets less blood than normal. They can last from a few minutes up to a day.', image: require('../../../assets/guides/stroke/stroke.jpg') },
      { stepNumber: 2, title: 'Look for two or more symptoms of a stroke', description: 'Common stroke symptoms include sudden numbness, weakness, confusion, difficulty speaking or understanding, vision problems, trouble walking, and severe headache.', image: require('../../../assets/guides/stroke/stroke01.jpg') },
      { stepNumber: 3, title: 'Do the F.A.S.T test.', description: 'Face drooping, A: Arm weakness, S: Speech difficulty, T: Time to call 911.', image: require('../../../assets/guides/stroke/stroke02.jpg') },
      { stepNumber: 4, title: 'Method 2 Medical Attention for the Stroke Victim', description: 'Once emergency services are called, the person should be taken to the hospital for immediate medical attention.', image: require('../../../assets/guides/stroke/stroke1.jpg') },
      { stepNumber: 5, title: 'Allow the doctor to do tests and a check up', description: 'The doctor will perform necessary tests and examinations to determine the type and severity of the stroke.', image: require('../../../assets/guides/stroke/stroke2.jpg') },
      { stepNumber: 6, title: 'Discuss treatment options with the doctor', description: 'The doctor will discuss treatment options such as medications or surgical procedures based on the patient\'s condition.', image: require('../../../assets/guides/stroke/stroke3.jpg') },
    ],
    warnings: ['Do not give aspirin or blood thinners unless directed by a doctor', 'Do not give food or drink to an unconscious or confused person', 'Do not delay seeking medical attention'],
    whenToCallEmergency: ['Person shows signs of stroke (F.A.S.T symptoms)', 'Person is unconscious or unresponsive', 'Person has severe headache with no known cause', 'Person has sudden vision changes or difficulty speaking'],
  },
  {
    _id: 'local_poison',
    title: 'Poisoning — Emergency Care',
    description: 'Poisoning is a medical emergency requiring immediate attention.',
    category: 'poisoning', severity: 'critical', isOfflineAvailable: true,
    steps: [
      { stepNumber: 1, title: 'Getting Immediate Help', description: 'If you suspect poisoning, call 911 or Poison Control (1-800-222-1222) immediately.', image: require('../../../assets/guides/poison/poison1.jpg') },
      { stepNumber: 2, title: 'Get immediate help if you think someone poisoned themself intentionally', description: 'If you suspect intentional poisoning, call 911 immediately and do not leave the person alone.', image: require('../../../assets/guides/poison/poison2.jpg') },
      { stepNumber: 3, title: 'Contact Poison Control if there are no symptoms', description: 'If the person is conscious and alert, contact Poison Control for guidance even if there are no symptoms.', image: require('../../../assets/guides/poison/poison3.jpg') },
      { stepNumber: 4, title: 'Provide as much information as you can to the medical professionals.', description: 'Tell them what substance was ingested, inhaled, or absorbed, and when it happened.', image: require('../../../assets/guides/poison/poison4.jpg') },
      { stepNumber: 5, title: 'Accompany the person while they get medical care if you can', description: 'Stay with the person until they receive medical care and provide any necessary information to medical staff.', image: require('../../../assets/guides/poison/poison5.jpg') },
    ],
    warnings: ['Never induce vomiting unless told to by Poison Control', 'Do not give anything to eat or drink', 'Do not leave the person alone'],
    assumptions: ['Person is unconscious or unresponsive', 'Person is having seizures', 'Severe difficulty breathing', 'Unknown substance was ingested'],
  },
];

export { LOCAL_GUIDES };

// Reads the saved server guides. Returns an empty list if nothing is saved.
const readCache = async () => {
  try {
    const raw = await AsyncStorage.getItem(SERVER_CACHE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

export default function GuidesListScreen({ navigation, route }) {
  const routeCategory = route.params?.category ?? null;

  const [serverGuides, setServerGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [infoVisible, setInfoVisible] = useState(false);

  // Shows the saved guides right away, then fetches the latest from the server when online.
  const loadGuides = useCallback(async () => {
    const cached = await readCache();
    setServerGuides(cached);

    let online = false;
    try {
      const net = await NetInfo.fetch();
      online = !!net.isConnected && net.isInternetReachable !== false;
    } catch {
      online = false;
    }
    setOffline(!online);

    if (online) {
      try {
        const data = await getAllGuides({});
        const list = (data?.guides || []).filter((g) => g && g.title);
        setServerGuides(list);
        setOffline(false);
        await AsyncStorage.setItem(SERVER_CACHE_KEY, JSON.stringify(list));
      } catch {
        // Server unreachable: keep the saved guides already shown.
        setOffline(true);
      }
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  // Refreshes every time the screen opens, so newly published guides appear.
  useFocusEffect(
    useCallback(() => {
      loadGuides();
    }, [loadGuides])
  );

  // Server guides plus built-in guides. A built-in guide is hidden when the server
  // already has a guide in the same category, so the admin version replaces it.
  const allGuides = useMemo(() => {
    const serverCategories = new Set(serverGuides.map((g) => normalizeCategory(g.category)));
    const builtIn = LOCAL_GUIDES.filter((g) => !serverCategories.has(normalizeCategory(g.category)));
    return [...serverGuides, ...builtIn];
  }, [serverGuides]);

  const displayGuides = useMemo(() => {
    const cat = routeCategory ? normalizeCategory(routeCategory) : null;
    const q = searchQuery.trim().toLowerCase();

    return allGuides
      .filter((g) => !cat || normalizeCategory(g.category) === cat)
      .filter((g) => {
        if (!q) return true;
        return (
          (g.title || '').toLowerCase().includes(q) ||
          (g.description || '').toLowerCase().includes(q) ||
          normalizeCategory(g.category).includes(q) ||
          (g.severity || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  }, [allGuides, routeCategory, searchQuery]);

  const onRefresh = () => {
    setRefreshing(true);
    loadGuides();
  };

  const renderGuide = ({ item }) => {
    const iconName = CATEGORY_ICONS[normalizeCategory(item.category)] || DEFAULT_ICON;
    const stepCount = item.steps?.length || item.cprModes?.adult?.steps?.length || 0;
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('GuideDetail', {
          guideId: item._id,
          title: item.title,
          localGuide: item,
        })}
        activeOpacity={0.75}
      >
        <View style={styles.cardRow}>
          <View style={styles.guideIconWrap}>
            <Ionicons name={iconName} size={22} color={RED} />
          </View>
          <View style={styles.cardBody}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.severityText}>{(item.severity || 'info').toUpperCase()}</Text>
            </View>
            <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
            <View style={styles.cardFooter}>
              <Text style={styles.stepsText}>
                {item.hasCprModes ? '3 age groups' : `${stepCount} steps`}
              </Text>
              <Text style={styles.viewGuideText}>View guide →</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />

      <SafeAreaView style={styles.appHeader}>
        <View style={styles.hdrInner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hdrTitle}>First Aid Guides</Text>
            <Text style={styles.hdrSub}>Step-by-step first aid instructions</Text>
          </View>
        </View>
      </SafeAreaView>

      {offline && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline" size={14} color="#d35400" />
          <Text style={styles.offlineText}>Offline — showing saved guides</Text>
        </View>
      )}

      <View style={styles.searchSection}>
        <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
          <Ionicons name="search" size={16} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search guides (e.g., CPR, burns)..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color="#999" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          <Text style={styles.filterLabel}>
            {routeCategory ? `Category: ${labelFor(normalizeCategory(routeCategory))}` : 'All Categories'}
          </Text>
          {routeCategory && (
            <TouchableOpacity
              style={styles.clearFilterBtn}
              onPress={() => navigation.setParams({ category: null })}
            >
              <Ionicons name="close-circle" size={13} color={RED} />
              <Text style={styles.clearFilterText}>Show All</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading && displayGuides.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={RED} />
          <Text style={styles.loadingText}>Loading First Aid Guides...</Text>
        </View>
      ) : (
        <FlatList
          data={displayGuides}
          keyExtractor={(item) => String(item._id)}
          renderItem={renderGuide}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={RED} />}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="search-outline" size={42} color="#ccc" />
              <Text style={styles.emptyTitle}>No Guides Found</Text>
              <Text style={styles.emptySub}>Try searching for another topic or clear filters.</Text>
            </View>
          }
        />
      )}

      <InfoModal visible={infoVisible} onClose={() => setInfoVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },

  appHeader: { backgroundColor: RED, elevation: 6, shadowColor: '#c0392b', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 8, paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0 },
  hdrInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 25, paddingBottom: 9 },
  hdrTitle: { fontSize: 17, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  hdrSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 1 },

  offlineBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fef5ec', paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#fbe3d0' },
  offlineText: { fontSize: 11, color: '#d35400', fontWeight: '600' },

  searchSection: { backgroundColor: '#fff', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: BORDER },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f5f6f8', borderRadius: 10, paddingHorizontal: 12, height: 40, borderWidth: 1, borderColor: BORDER },
  searchBarFocused: { borderColor: BORDER, backgroundColor: '#f5f6f8' },
  searchInput: { flex: 1, fontSize: 13, color: TEXT },
  filterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  filterLabel: { fontSize: 12.5, fontWeight: '700', color: TEXT },
  clearFilterBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  clearFilterText: { fontSize: 11, color: RED, fontWeight: '600' },

  listContent: { padding: 16, paddingBottom: 30 },
  card: {
    backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: BORDER,
    padding: 16, marginBottom: 12,
    shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  guideIconWrap: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  cardBody: { flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '900', color: '#0f172a', letterSpacing: 0.2 },
  severityText: { fontSize: 11, fontWeight: '800', color: '#0f172a', letterSpacing: 0.6 },
  cardDesc: { fontSize: 13, color: '#0f172a', fontWeight: '500', lineHeight: 18, marginBottom: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepsText: { fontSize: 12, color: '#0f172a', fontWeight: '600' },
  viewGuideText: { fontSize: 13, color: '#0f172a', fontWeight: '800' },

  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  loadingText: { marginTop: 10, fontSize: 13, color: MUTED },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: TEXT, marginTop: 10 },
  emptySub: { fontSize: 12, color: MUTED, textAlign: 'center', marginTop: 4 },
});

const infoStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f6f8' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#e74c3c', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 13, fontWeight: '600', color: '#fff', marginTop: 2 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  disclaimer: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#fef9e7', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#fef0c0' },
  disclaimerText: { flex: 1, fontSize: 12.5, color: '#856404', lineHeight: 16 },
  section: { marginBottom: 18 },
  sectionHeader: { marginBottom: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#555', textTransform: 'uppercase', letterSpacing: 0.5 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 6, borderWidth: 1, borderColor: '#eef0f2' },
  sourceRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, paddingRight: 8 },
  sourceTitle: { fontSize: 13, color: '#333', fontWeight: '500', flex: 1 },
  appInfo: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginTop: 10, alignItems: 'center', borderWidth: 1, borderColor: '#eee' },
  appInfoTitle: { fontSize: 13, fontWeight: '700', color: '#1a1a2e', marginBottom: 4 },
  appInfoText: { fontSize: 11, color: '#888', marginTop: 2, textAlign: 'center' },
});