import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PrefsProvider, usePrefs } from './src/context/PrefsContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { loadServerConfig } from './src/lib/config';
import Navigation from './src/navigation';

function Gate() {
  const { ready, c, scheme } = usePrefs();
  const { loading } = useAuth();
  const [cfg, setCfg] = useState(false);

  useEffect(() => {
    loadServerConfig().finally(() => setCfg(true));
  }, []);

  if (!ready || !cfg || loading) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={c.primary} />
      </View>
    );
  }
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} backgroundColor={c.bg} />
      <Navigation />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <PrefsProvider>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </PrefsProvider>
    </SafeAreaProvider>
  );
}
