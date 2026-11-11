import React, { useCallback, useEffect } from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useApp } from '../state/AppContext';
import type { CharacterStackParamList, MainTabParamList, RootStackParamList } from '../types/navigation';
import { colors } from '../theme/colors';
import { navigationRef } from './NavigationContext';
import { BottomTabBar } from './BottomTabBar';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { PasswordResetRequestScreen } from '../screens/auth/PasswordResetRequestScreen';
import { PasswordResetConfirmScreen } from '../screens/auth/PasswordResetConfirmScreen';
import { CharacterListScreen } from '../screens/characters/CharacterListScreen';
import { PeachGirlsScreen } from '../screens/group/PeachGirlsScreen';
import { CharacterProfileScreen } from '../screens/characters/CharacterProfileScreen';
import { CharacterChannelScreen } from '../screens/characters/CharacterChannelScreen';
import { ChatListScreen } from '../screens/chat/ChatListScreen';
import { ChatRoomScreen } from '../screens/chat/ChatRoomScreen';
import { ChatRoomSettingsScreen } from '../screens/chat/ChatRoomSettingsScreen';
import { SubscriptionScreen } from '../screens/subscription/SubscriptionScreen';
import { SubscriptionCheckoutScreen } from '../screens/subscription/SubscriptionCheckoutScreen';
import { MoreScreen } from '../screens/more/MoreScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { ProfileEditScreen } from '../screens/profile/ProfileEditScreen';
import { NotificationSettingsScreen } from '../screens/settings/NotificationSettingsScreen';
import { PaymentHistoryScreen } from '../screens/more/PaymentHistoryScreen';
import { NoticesScreen } from '../screens/more/NoticesScreen';
import { CustomerSupportScreen } from '../screens/more/CustomerSupportScreen';
import { PrivacyPolicyScreen } from '../screens/more/PrivacyPolicyScreen';
import { setOpenChatListener, takePendingChat } from '../services/pushService';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();
const Characters = createNativeStackNavigator<CharacterStackParamList>();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.peachPrimary,
    background: colors.background,
    card: colors.background,
    text: colors.textPrimary,
    border: colors.borderLight,
    notification: colors.peachPrimary,
  },
};

const authNavigationTheme = {
  ...navigationTheme,
  colors: { ...navigationTheme.colors, background: 'transparent' },
};

function CharacterScreens() {
  return (
    <Characters.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Characters.Screen name="CharacterList" component={CharacterListScreen} />
      <Characters.Screen name="PeachGirls" component={PeachGirlsScreen} />
    </Characters.Navigator>
  );
}

function MainTabs() {
  return (
    <Tabs.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <BottomTabBar {...props} />}>
      <Tabs.Screen name="CharactersTab" component={CharacterScreens} />
      <Tabs.Screen name="ChatTab" component={ChatListScreen} />
      <Tabs.Screen name="MoreTab" component={MoreScreen} />
    </Tabs.Navigator>
  );
}

export function AppNavigator({ onRouteChange }: { onRouteChange?: (name: string | undefined) => void }) {
  const { isAuthenticated, characters } = useApp();

  // 알림을 눌러 연 채팅방으로 이동한다 (S15P31C109-280). 로그인 전이면 꺼내지 않고 남겨 두었다가 로그인 뒤 이동한다.
  // 이 화면은 캐릭터 목록을 받은 뒤에만 그려지므로, 목록에 없는 캐릭터(삭제 등)는 버린다
  const openPendingChat = useCallback(() => {
    if (!isAuthenticated || !navigationRef.isReady()) return;
    const characterId = takePendingChat();
    if (characterId && characters.some(({ id }) => id === characterId)) {
      navigationRef.navigate('ChatRoom', { characterId });
    }
  }, [isAuthenticated, characters]);
  useEffect(() => {
    openPendingChat();
    return setOpenChatListener(openPendingChat);
  }, [openPendingChat]);

  const handleRouteChange = () => onRouteChange?.(navigationRef.getCurrentRoute()?.name);

  return (
    <NavigationContainer ref={navigationRef} onReady={() => { openPendingChat(); handleRouteChange(); }} onStateChange={handleRouteChange} theme={isAuthenticated ? navigationTheme : authNavigationTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: isAuthenticated ? colors.background : 'transparent' } }}>
        {isAuthenticated ? (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="Subscription" component={SubscriptionScreen} />
            <Stack.Screen name="SubscriptionCheckout" component={SubscriptionCheckoutScreen} />
            <Stack.Screen name="CharacterProfile" component={CharacterProfileScreen} />
            <Stack.Screen name="CharacterChannel" component={CharacterChannelScreen} />
            <Stack.Screen name="ChatRoom" component={ChatRoomScreen} />
            <Stack.Screen name="ChatRoomSettings" component={ChatRoomSettingsScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="ProfileEdit" component={ProfileEditScreen} />
            <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
            <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} />
            <Stack.Screen name="Notices" component={NoticesScreen} />
            <Stack.Screen name="CustomerSupport" component={CustomerSupportScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
            {/* 비밀번호 재설정 (S15P31C109-344). 로그인 없이 들어온다 */}
            <Stack.Screen name="PasswordResetRequest" component={PasswordResetRequestScreen} />
            <Stack.Screen name="PasswordResetConfirm" component={PasswordResetConfirmScreen} />
          </>
        )}
        <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
