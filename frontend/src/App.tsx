import { Text } from './components/common/AppText';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './state/AppContext';
import { NoticeProvider } from './state/NoticeContext';
import { AppNavigator } from './navigation/AppNavigator';
import { colors } from './theme/colors';
import { AuthBackground } from './components/auth/AuthBrand';
import { StartupScreen } from './screens/auth/StartupScreen';
import { NoticeHost } from './components/common/NoticeHost';
import { pushService } from './services/pushService';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function AppContent() {
  const { isAuthenticated, isRestoringSession, characters, charactersLoading, charactersError, refreshCharacters } = useApp();
  const [isSplashDone, setIsSplashDone] = useState(false);
  const finishStartup = useCallback(() => setIsSplashDone(true), []);
  // 알림을 눌러 앱이 열린 경우도 처리해야 하므로 시작하자마자 듣는다. 이동은 AppNavigator가 준비된 뒤에 한다
  useEffect(() => pushService.listenForNotificationOpens(), []);
  // 시작 화면은 로고 표시가 끝나고 자동 로그인 확인도 끝나야 넘어간다 (로그인 화면이 잠깐 보였다 사라지지 않게).
  const isStarting = !isSplashDone || isRestoringSession;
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
      <NoticeHost />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        {/* 앱 테마 안내창·짧은 안내 (기본 alert 대신, S15P31C109-307) */}
        <NoticeProvider>
          <AppContent />
        </NoticeProvider>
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
