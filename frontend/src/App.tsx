import { Text } from './components/common/AppText';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './state/AppContext';
import { AppNavigator } from './navigation/AppNavigator';
import { colors } from './theme/colors';
import { AuthBackground } from './components/auth/AuthBrand';
import { StartupScreen } from './screens/auth/StartupScreen';
import { NoticeHost } from './components/common/NoticeHost';
import type { CharacterStackParamList, MainTabParamList, RootStackParamList } from './types/navigation';

void SplashScreen.preventAutoHideAsync().catch(() => {});

const screenTopBackgrounds: Record<string, string> = {
  Login: 'transparent',
  Register: colors.background,
  MainTabs: colors.background,
  CharactersTab: colors.background,
  CharacterList: colors.background,
  PeachGirls: colors.background,
  ChatTab: colors.background,
  MoreTab: colors.background,
  Subscription: colors.membershipBackground,
  SubscriptionCheckout: colors.membershipBackground,
  CharacterProfile: '#05080D',
  CharacterChannel: colors.backgroundTertiary,
  ChatRoom: colors.backgroundSecondary,
  Settings: colors.membershipBackground,
  NotificationSettings: colors.membershipBackground,
  CustomerSupport: colors.membershipBackground,
  PaymentHistory: colors.white,
  ChatRoomSettings: colors.backgroundSecondary,
  ProfileEdit: colors.white,
  Notices: colors.membershipBackground,
} satisfies Record<keyof RootStackParamList | keyof MainTabParamList | keyof CharacterStackParamList, string>;

function AppContent() {
  const { isAuthenticated, isRestoringSession, characters, charactersLoading, charactersError, refreshCharacters } = useApp();
  const [isSplashDone, setIsSplashDone] = useState(false);
  const [routeName, setRouteName] = useState<string | undefined>();
  const insets = useSafeAreaInsets();
  const finishStartup = useCallback(() => setIsSplashDone(true), []);
  // 시작 화면은 로고 표시가 끝나고 자동 로그인 확인도 끝나야 넘어간다 (로그인 화면이 잠깐 보였다 사라지지 않게).
  const isStarting = !isSplashDone || isRestoringSession;
  const showAuthBackground = isStarting || !isAuthenticated;
  const topBackgroundColor = showAuthBackground && routeName !== 'Register'
    ? 'transparent'
    : screenTopBackgrounds[routeName ?? ''] ?? colors.background;

  return (
    <View style={[styles.container, showAuthBackground && styles.authContainer,
      !showAuthBackground && (topBackgroundColor === colors.membershipBackground || topBackgroundColor === colors.white)
        && { backgroundColor: topBackgroundColor }]}>
      {showAuthBackground && <AuthBackground />}
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar style={!showAuthBackground && routeName === 'CharacterProfile' ? 'light' : 'dark'} />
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
            <AppNavigator onRouteChange={setRouteName} />
          )}
        </View>
      </SafeAreaView>
      {!isStarting && (
        <View pointerEvents="none" style={[styles.statusBarBackground, {
          height: insets.top,
          backgroundColor: topBackgroundColor,
        }]} />
      )}
      <NoticeHost />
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
  statusBarBackground: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  loadingText: { color: colors.textPrimary, fontSize: 16, textAlign: 'center' },
  retry: { padding: 16, borderRadius: 12, backgroundColor: colors.peachLight },
});
