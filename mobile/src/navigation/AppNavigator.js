import React from 'react';
import { View, StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import AuthNavigator from './AuthNavigator';
import TabNavigator from './TabNavigator';
import AdminNavigator from './AdminNavigator';
import OfflineDownloadPrompt from '../components/OfflineDownloadPrompt';

export default function AppNavigator() {
  const { isAuthenticated, isGuest, role, authInitialRoute, user } = useSelector((state) => state.auth);

  // Single source of truth for the device StatusBar.
  // Admin uses a dark bar; everyone else uses a light bar.
  const isAdmin = isAuthenticated && !isGuest && role === 'admin';

  // Guests and registered users see the download prompt. Admins do not.
  const showDownloadPrompt = (isGuest || isAuthenticated) && !isAdmin;

  // Each guest session and each registered account gets its own prompt.
  const accountKey = isGuest
    ? 'guest'
    : String(user?.id || user?._id || user?.email || 'guest');

  return (
    <View style={{ flex: 1 }}>
      <NavigationContainer>
        <StatusBar
          barStyle={isAdmin ? 'light-content' : 'dark-content'}
          backgroundColor={isAdmin ? '#1a1a2e' : '#e74c3c'}
        />
        {isGuest ? (
          <TabNavigator />
        ) : !isAuthenticated ? (
          <AuthNavigator initialRouteName={authInitialRoute || 'Login'} />
        ) : role === 'admin' ? (
          <AdminNavigator />
        ) : (
          <TabNavigator />
        )}
      </NavigationContainer>

      {showDownloadPrompt && <OfflineDownloadPrompt accountKey={accountKey} />}
    </View>
  );
}