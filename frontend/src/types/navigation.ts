import type { NavigatorScreenParams } from '@react-navigation/native';
import type { CharacterId } from './character';
import type { PlanTier } from './subscription';

export type CharacterStackParamList = {
  CharacterList: undefined;
  PeachGirls: undefined;
};

export type MainTabParamList = {
  CharactersTab: NavigatorScreenParams<CharacterStackParamList> | undefined;
  ChatTab: undefined;
  MoreTab: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  Subscription: undefined;
  // 결제 수단 선택. 유료 플랜(PRO·MAX)만 넘긴다
  SubscriptionCheckout: { planCode: Exclude<PlanTier, 'FREE'> };
  CharacterProfile: { characterId: CharacterId };
  CharacterChannel: { characterId: CharacterId };
  ChatRoom: { characterId: CharacterId };
  ChatRoomSettings: { characterId: CharacterId };
  Settings: undefined;
  ProfileEdit: undefined;
  NotificationSettings: undefined;
  PaymentHistory: undefined;
  Notices: undefined;
  CustomerSupport: undefined;
  PrivacyPolicy: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
