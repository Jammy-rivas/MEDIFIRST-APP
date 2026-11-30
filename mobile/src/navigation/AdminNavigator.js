import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';

import AdminHomeScreen from '../screens/admin/AdminHomeScreen';
import SystemLogsScreen from '../screens/admin/SystemLogsScreen';
import GuideDetailEnhancedScreen from '../screens/firstAid/GuideDetailEnhancedScreen';
import {
  AdminReports,
  AdminConcerns,
  AdminUsage,
  AdminContent,
  AdminActivity,
  AdminHospitals,
  AdminChatbot,
  AdminUsers,
  AdminHotlines,
  AdminSettings,
} from '../screens/admin/AdminScreens';

const Stack = createStackNavigator();

export default function AdminNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="AdminHome"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="AdminHome" component={AdminHomeScreen} />
      <Stack.Screen name="AdminReports" component={AdminReports} />
      <Stack.Screen name="AdminConcerns" component={AdminConcerns} />
      <Stack.Screen name="AdminUsage" component={AdminUsage} />
      <Stack.Screen name="AdminContent" component={AdminContent} />
      <Stack.Screen name="AdminActivity" component={AdminActivity} />
      <Stack.Screen name="AdminHospitals" component={AdminHospitals} />
      <Stack.Screen name="AdminChatbot" component={AdminChatbot} />
      <Stack.Screen name="AdminUsers" component={AdminUsers} />
      <Stack.Screen name="AdminHotlines" component={AdminHotlines} />
      <Stack.Screen name="AdminSettings" component={AdminSettings} />
      <Stack.Screen name="SystemLogs" component={SystemLogsScreen} />
      <Stack.Screen name="GuideDetail" component={GuideDetailEnhancedScreen} />
    </Stack.Navigator>
  );
}