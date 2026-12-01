import React, { useEffect } from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ActivityIndicator, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { store, persistor } from './src/store/store';
import AppNavigator from './src/navigation/AppNavigator';
import { setGuestMode, logout } from './src/store/authSlice';
import api, { setUnauthorizedHandler } from './src/api/axiosConfig';
import MaintenanceGate from './src/components/MaintenanceGate';

function AppContent() {
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state) => state.auth);

  // If the server rejects the login token (account deleted or reset), log out.
  useEffect(() => {
    setUnauthorizedHandler(() => dispatch(logout()));
  }, [dispatch]);

  // On every app open, check the saved login still belongs to an existing account.
  // A deleted account gets a 401, and the handler above logs it out.
  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        if (token) await api.get('/auth/me');
      } catch (_) {
        // Network errors are ignored here. A 401 is handled by the handler above.
      }
    })();
  }, []);

  useEffect(() => {
    // If not authenticated, set guest mode automatically
    if (!isAuthenticated) {
      dispatch(setGuestMode());
    }
  }, []);

  // AppNavigator already has NavigationContainer inside it.
  // MaintenanceGate shows a notice to regular users while maintenance mode is on.
  return (
    <MaintenanceGate>
      <AppNavigator />
    </MaintenanceGate>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider store={store}>
        <PersistGate
          loading={
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#e74c3c" />
            </View>
          }
          persistor={persistor}
        >
          <AppContent />
        </PersistGate>
      </Provider>
    </GestureHandlerRootView>
  );
}