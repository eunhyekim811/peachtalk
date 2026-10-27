import { Text } from './components/common/AppText';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './state/AppContext';
import { AppNavigator } from './navigation/AppNavigator';
import { colors } from './theme/colors';
import { AuthBackground } from './components/auth/AuthBrand';
import { StartupScreen } from './screens/auth/StartupScreen';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function AppContent() {
  const { isAuthenticated, characters, charactersLoading, charactersError, refreshCharacters } = useApp();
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
          ) : isAuthenticated && (charactersLoading || charactersError || characters.length === 0) ? (
            <View style={styles.loading}>
              {charactersLoading ? <ActivityIndicator color={colors.peachPrimary} accessibilityLabel="캐릭터 불러오는 중" /> : (
                <>
                  <Text style={styles.loadingText}>{charactersError ? '캐릭터 정보를 불러오지 못했습니다.' : '등록된 캐릭터가 없습니다.'}</Text>
                  <TouchableOpacity onPress={() => void refreshCharacters()} accessibilityRole="button" style={styles.retry}>
                    <Text style={styles.loadingText}>다시 불러오기</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          ) : (
            <AppNavigator />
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
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  loadingText: { color: colors.textPrimary, fontSize: 16, textAlign: 'center' },
  retry: { padding: 16, borderRadius: 12, backgroundColor: colors.peachLight },
});
