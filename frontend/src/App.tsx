import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './state/AppContext';
import { AppNavigator } from './navigation/AppNavigator';
import { DevScenarioModal } from './components/dev/DevScenarioModal';
import { colors } from './theme/colors';
import { AuthBackground } from './components/auth/AuthBrand';
import { StartupScreen } from './screens/auth/StartupScreen';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function AppContent() {
  const { isAuthenticated } = useApp();
  const [isStarting, setIsStarting] = useState(true);
  const finishStartup = useCallback(() => setIsStarting(false), []);
  const showAuthBackground = isStarting || !isAuthenticated;

  return (
    <View style={[styles.container, showAuthBackground && styles.authContainer]}>
      {showAuthBackground && <AuthBackground />}
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <View style={styles.content}>
          {isStarting ? (
            <StartupScreen onFinish={finishStartup} />
          ) : (
            <>
              <AppNavigator />
              {isAuthenticated && <DevScenarioModal />}
            </>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  authContainer: { backgroundColor: colors.backgroundSecondary },
  safeArea: { flex: 1 },
  content: { flex: 1 },
});
