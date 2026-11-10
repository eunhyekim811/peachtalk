import React from 'react';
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
  const { isAuthenticated } = useApp();
  const handleRouteChange = () => onRouteChange?.(navigationRef.getCurrentRoute()?.name);

  return (
    <NavigationContainer ref={navigationRef} theme={isAuthenticated ? navigationTheme : authNavigationTheme}
      onReady={handleRouteChange} onStateChange={handleRouteChange}>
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
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
