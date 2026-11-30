import React, { useEffect } from 'react';
import { View, StatusBar, Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSelector, useDispatch } from 'react-redux';
import { getUserNotifications } from '../api/adminApi';
import { setUnread, loadSeenIds, computeUnread } from '../store/notifSlice';

// ── Screens ──
import GuestHomeScreen from '../screens/home/GuestHomeScreen';
import UserHomeScreen from '../screens/home/UserHomeScreen';
import GuidesListScreen from '../screens/firstAid/GuidesListScreen';
import GuestGuidesListScreen from '../screens/firstAid/GuestGuidesListScreen';
import GuideDetailEnhancedScreen from '../screens/firstAid/GuideDetailEnhancedScreen';
import EmergencyScreen from '../screens/emergency/EmergencyScreen';
import ProfileStack from '../screens/profile/ProfileStack';
import ChatbotScreen from '../screens/chatbot/ChatbotScreen';
import ChatHistoryScreen from '../screens/chatbot/ChatHistoryScreen';
import ChatMenuScreen from '../screens/chatbot/ChatMenuScreen';
import HospitalLocatorScreen from '../screens/hospital/HospitalLocatorScreen';
import GuestHospitalLocatorScreen from '../screens/hospital/GuestHospitalLocatorScreen';
import VideoInstructionsScreen from '../screens/videos/VideoInstructionsScreen';
import NotificationsScreen from '../screens/home/NotificationsScreen';
import GuestAlertsScreen from '../screens/home/GuestAlertsScreen';
import SourcesScreen from '../screens/home/SourcesScreen';
import GuestEmergencyScreen from '../screens/emergency/GuestEmergencyScreen';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

// ── Guides Stack ──
function GuidesStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="GuidesList"
        component={GuidesListScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="GuideDetail"
        component={GuideDetailEnhancedScreen}
        options={{
          title: 'Guide Detail',
          headerStyle: { backgroundColor: '#e74c3c' },
          headerTintColor: '#fff',
        }}
      />
      <Stack.Screen
        name="Sources"
        component={SourcesScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

// ── Guest Guides Stack ──
function GuestGuidesStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="GuidesList"
        component={GuestGuidesListScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="GuideDetail"
        component={GuideDetailEnhancedScreen}
        options={{
          title: 'Guide Detail',
          headerStyle: { backgroundColor: '#e74c3c' },
          headerTintColor: '#fff',
        }}
      />
      <Stack.Screen
        name="Sources"
        component={SourcesScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

// ── Guest Stack ──
function GuestStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="Home"
        component={GuestHomeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Guides"
        component={GuestGuidesStack}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Chatbot"
        component={ChatbotScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Hospital"
        component={GuestHospitalLocatorScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="GuestAlerts"
        component={GuestAlertsScreen}
        options={{ headerShown: false }}
        />
      <Stack.Screen
        name="GuestEmergency"
        component={GuestEmergencyScreen}
        options={{ headerShown: false }}
      />  
      <Stack.Screen
        name="Sources"
        component={SourcesScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Videos"
        component={VideoInstructionsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ChatHistory"
        component={ChatHistoryScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ChatMenu"
        component={ChatMenuScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

// ── Main Tab Navigator (inner, hidden from wrapper) ──
function MainTabs() {
  const unreadAlerts = useSelector((state) => state.notif?.unread || 0);
  const dispatch = useDispatch();

  // Populate the navbar unread badge once at launch (no continuous refetching)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const d = await getUserNotifications();
        const list = d.notifications || [];
        const seen = await loadSeenIds();
        const unread = computeUnread(list, seen);
        if (active) dispatch(setUnread(unread));
      } catch { /* ignore */ }
    })();
    return () => { active = false; };
  }, []);

  return (
    <Tab.Navigator
      screenListeners={({ route }) => ({
        focus: () => {
          // Restore correct status bar color per tab when focused
          StatusBar.setBarStyle('light-content');
          if (Platform.OS === 'android') {
            const colors = {
              Hospital: '#27ae60',
              Home:     '#e74c3c',
              Guides:   '#e74c3c',
              Emergency:'#e74c3c',
              Profile:  '#e74c3c',
              Chatbot:  '#e74c3c',
              Notifications: '#e74c3c',
            };
            StatusBar.setBackgroundColor(colors[route.name] || '#e74c3c');
          }
          // Clear the unread badge when the Notifications tab is opened
          if (route.name === 'Notifications') {
            dispatch({ type: 'notif/clearUnread' });
          }
        },
      })}
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          const icons = {
            Home:      focused ? 'home'    : 'home-outline',
            Guides:    focused ? 'book'    : 'book-outline',
            Hospital:  focused ? 'hospital-marker' : 'hospital-marker',
            Emergency: focused ? 'warning' : 'warning-outline',
            Profile:   focused ? 'person'  : 'person-outline',
            Notifications: focused ? 'notifications' : 'notifications-outline',
          };
          if (route.name === 'Hospital') {
            return <MaterialCommunityIcons name={icons.Hospital} size={size} color={color} />;
          }
          return <Ionicons name={icons[route.name]} size={size} color={color} />;
        },
        tabBarActiveTintColor:   '#e74c3c',
        tabBarInactiveTintColor: 'gray',
        tabBarStyle:             { paddingBottom: 5, height: 60 },
        headerStyle:             { backgroundColor: '#e74c3c' },
        headerTintColor:         '#fff',
        headerTitleStyle:        { fontWeight: 'bold' },
      })}
    >
      <Tab.Screen
        name="Home"
        component={UserHomeScreen}
        options={{ headerShown: false, sceneContainerStyle: { marginTop: 0, paddingTop: 0 } }}
      />
      <Tab.Screen
        name="Guides"
        component={GuidesStack}
        options={{ headerShown: false }}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            // Prevent default behavior
            e.preventDefault();
            // Navigate to GuidesList with NO category (show all guides)
            navigation.navigate('Guides', {
              screen: 'GuidesList',
              params: { category: null }
            });
          },
        })}
      />
      <Tab.Screen
        name="Hospital"
        component={HospitalLocatorScreen}
        options={{ headerShown: false, sceneContainerStyle: { marginTop: 0, paddingTop: 0 } }}
      />
      <Tab.Screen
        name="Emergency"
        component={EmergencyScreen}
        options={{
          headerShown: false,
          sceneContainerStyle: { marginTop: 0, paddingTop: 0 },
          tabBarLabel: 'Emergency',
          tabBarBadge: '!',
          tabBarBadgeStyle: { backgroundColor: '#e74c3c', color: '#fff' },
        }}
      />
      {/* Chatbot hidden from tab bar but still navigable via floating button */}
      <Tab.Screen
        name="Chatbot"
        component={ChatbotScreen}
        options={{
          tabBarButton: () => null,
          headerShown: false,
        }}
      />
      {/* Videos hidden from tab bar but navigable from home tool */}
      <Tab.Screen
        name="Videos"
        component={VideoInstructionsScreen}
        options={{
          tabBarButton: () => null,
          headerShown: false,
        }}
      />
      {/* Sources hidden from tab bar but navigable from home info icon */}
      <Tab.Screen
        name="Sources"
        component={SourcesScreen}
        options={{
          tabBarButton: () => null,
          headerShown: false,
        }}
      />
      {/* Notifications screen */}
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{
          tabBarButton: () => null,
          headerShown: false,
        }}
      />
      {/* Profile: far right end */}
      <Tab.Screen
        name="Profile"
        component={ProfileStack}
        options={{
          headerShown: false,
          sceneContainerStyle: { marginTop: 0, paddingTop: 0 },
        }}
      />
    </Tab.Navigator>
  );
}

// ── Root: guest stack, or tabs wrapped with a stack for ChatHistory slide ──
export default function TabNavigator() {
  const { isAuthenticated, isGuest } = useSelector((state) => state.auth);

  if (isGuest || !isAuthenticated) {
    return <GuestStack />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, cardStyle: { backgroundColor: '#f5f5f5' } }}>
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Screen name="ChatHistory" component={ChatHistoryScreen} />
      <Stack.Screen name="ChatMenu" component={ChatMenuScreen} />
    </Stack.Navigator>
  );
}