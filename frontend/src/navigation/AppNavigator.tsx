import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useApp } from '../state/AppContext';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';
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
import { MoreScreen } from '../screens/more/MoreScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { ProfileEditScreen } from '../screens/profile/ProfileEditScreen';
import { NotificationSettingsScreen } from '../screens/settings/NotificationSettingsScreen';
import { PaymentHistoryScreen } from '../screens/more/PaymentHistoryScreen';
import { NoticesScreen } from '../screens/more/NoticesScreen';
import { CustomerSupportScreen } from '../screens/more/CustomerSupportScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();

function MainTabs() {
  return (
    <Tabs.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <BottomTabBar {...props} />}>
      <Tabs.Screen name="CharactersTab" component={PeachGirlsScreen} />
      <Tabs.Screen name="MembersTab" component={CharacterListScreen} />
      <Tabs.Screen name="ChatTab" component={ChatListScreen} />
      <Tabs.Screen name="MoreTab" component={MoreScreen} />
    </Tabs.Navigator>
  );
}

export function AppNavigator() {
  const { isAuthenticated } = useApp();

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="Subscription" component={SubscriptionScreen} />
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
