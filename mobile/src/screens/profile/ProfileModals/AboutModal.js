import React from 'react';
import { View, Text, ScrollView, Modal, SafeAreaView } from 'react-native';
import ModalHeader from './ModalHeader';

const FEATURES = [
  ['First Aid Guides', 'Step-by-step guides with images and videos for emergencies such as CPR, choking, bleeding, burns, fractures, seizure, and stroke.'],
  ['Offline Access', 'Download the guides once and use them without an internet connection.'],
  ['AI Chatbot', 'Ask first aid questions and get guidance right away. You can start a new chat and open your chat history.'],
  ['Hospital Locator', 'With your location on, see nearby hospitals with their name, address, and phone number, and open directions in Google Maps.'],
  ['One-Tap Emergency Calls', 'Call emergency hotlines and your emergency contacts with one tap.'],
  ['Emergency Contacts and Medical Profile', 'Save your emergency contacts, blood type, allergies, medical conditions, and emergency notes.'],
  ['Emergency Center', 'Hotlines and first aid protocols you can read without leaving the screen.'],
  ['Location Sharing', 'Send your GPS location by SMS to your emergency contacts.'],
];

const Heading = ({ children }) => (
  <Text style={{ fontSize: 15, fontWeight: '800', color: '#1a1a2e', marginTop: 22, marginBottom: 8 }}>{children}</Text>
);
const Body = ({ children }) => (
  <Text style={{ fontSize: 13, color: '#555', lineHeight: 20 }}>{children}</Text>
);

export default function AboutModal({ visible, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
        <ModalHeader title="About MediFirst" onClose={onClose} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <View style={{ alignItems: 'center', paddingVertical: 20 }}>
            <Text style={{ fontSize: 26, fontWeight: '900', color: '#1a1a2e' }}>MediFirst</Text>
            <Text style={{ fontSize: 12, color: '#e74c3c', fontWeight: '700', marginTop: 4 }}>First Aid & Emergency Assistant</Text>
            <Text style={{ fontSize: 11, color: '#bbb', marginTop: 4 }}>Version 1.0.0</Text>
          </View>
          <View style={{ height: 1, backgroundColor: '#f0f0f0' }} />

          <Heading>What is MediFirst?</Heading>
          <Body>
            MediFirst is a mobile application that provides first aid assistance by using AI chatbot technology to support users in real-time medical-related traumatic scenarios.
          </Body>

          <Heading>Why we built it</Heading>
          <Body>
            In an emergency, every second counts. Many first aid apps need an internet connection, use complex medical terms, or do not give instant help. MediFirst brings first aid guides, an AI chatbot, offline access, and emergency tools together in one app.
          </Body>

          <Heading>What it does</Heading>
          {FEATURES.map(([title, desc]) => (
            <Text key={title} style={{ fontSize: 13, color: '#555', lineHeight: 20, marginBottom: 8 }}>
              <Text style={{ fontWeight: '800', color: '#1a1a2e' }}>{title}: </Text>
              {desc}
            </Text>
          ))}

          <Heading>Who can use it</Heading>
          <Body>
            Guests can use the first aid guides, offline download, hospital locator, one-tap emergency calls, and notifications without an account. Creating an account unlocks the AI chatbot, emergency contacts, medical profile, and location sharing.
          </Body>

          <Heading>Please note</Heading>
          <Body>
            MediFirst gives basic first aid guidance and does not replace professional medical care. In a serious emergency, call your local emergency number right away.
          </Body>

          <Heading>Developed by</Heading>
          <Body>Jammy Rivas, Eljei Nudalo, Kyle Olarte, and Paulo Serrado</Body>

          <Text style={{ fontSize: 11, color: '#ccc', textAlign: 'center', marginTop: 28 }}>MediFirst v1.0.0 — © 2026 All rights reserved.</Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}