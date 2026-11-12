import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { EMPTY_USER_PROFILE, type AuthSession, type RegistrationDetails, type UserProfile } from '../types/user';
import { Character, CharacterId } from '../types/character';
import { ChatRoomSettings, ChatRoomSettingsMap } from '../types/chatRoomSettings';
import { PlanTier } from '../types/subscription';
import { authService } from '../services/authService';
import { characterService } from '../services/characterService';
import { profileService, UpdateProfileParams } from '../services/profileService';
import { API_CONFIG, getSessionVersion, subscribeSession } from '../services/apiConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { colors } from '../theme/colors';
import { chatService } from '../services/chatService';
import type { ChatPreferences } from '../types/chatPreferences';
import { useChatPreferences } from './useChatPreferences';
import { pushService } from '../services/pushService';

const backgroundStorageKey = (memberId: string, characterId: CharacterId) => `chat-background-${memberId}-${characterId}`;

interface AppContextType {
  user: UserProfile;
  isAuthenticated: boolean;
  /** 앱 시작 시 저장된 로그인을 복원하는 중이면 true. 시작 화면이 이 값을 기다린다. */
  isRestoringSession: boolean;
  characters: Character[];
  charactersLoading: boolean;
  charactersError: boolean;
  currentPlan: PlanTier;
  chatRoomSettings: ChatRoomSettingsMap;
  hiddenChatIds: CharacterId[];
  chatPreferences: ChatPreferences;
  chatPreferencesReady: boolean;
  updateChatPreferences: (patch: Partial<ChatPreferences>) => void;
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string, name: string, details: RegistrationDetails) => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (params: UpdateProfileParams) => Promise<void>;
  setCurrentPlan: (plan: PlanTier) => void;
  markCharacterRead: (characterId: CharacterId, messageId?: string) => void;
  refreshCharacters: () => Promise<void>;
  /** 화면을 그대로 둔 채 캐릭터 목록을 다시 받아 바꾼다. 관리자가 바꾼 사진 등을 반영할 때 쓴다 (실패하면 예전 목록 유지) */
  refreshCharactersSilently: () => void;
  /** 상세 API로 받은 최신 캐릭터를 공통 목록에도 반영한다 (아바타·프로필 화면이 바로 같은 사진을 쓰도록) */
  applyCharacterDetail: (character: Character) => void;
  updateChatRoomSettings: (characterId: CharacterId, patch: Partial<ChatRoomSettings>) => void;
  leaveChatRoom: (characterId: CharacterId) => void;
  reopenChatRoom: (characterId: CharacterId) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile>(EMPTY_USER_PROFILE);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [charactersLoading, setCharactersLoading] = useState(true);
  const [charactersError, setCharactersError] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<PlanTier>('FREE');
  const [chatRoomSettings, setChatRoomSettings] = useState<ChatRoomSettingsMap>({});
  const [hiddenChatIds, setHiddenChatIds] = useState<CharacterId[]>([]);
  const { preferences: chatPreferences, ready: chatPreferencesReady, updatePreferences: updateChatPreferences } = useChatPreferences(user.id);
  const charactersRequest = useRef(0);

  const applyCharacters = (list: Character[]) => {
    setChatRoomSettings((previous) => Object.fromEntries(list.map(({ id, name }) => [id, Object.prototype.hasOwnProperty.call(previous, id) ? previous[id] : {
      roomName: `${name}와의 대화방`,
      backgroundColor: colors.chatBackground, backgroundImageUri: null,
    }])));
    setCharacters(list);
  };

  const loadCharacters = async () => {
    const requestId = ++charactersRequest.current;
    setCharactersLoading(true);
    setCharactersError(false);
    try {
      const list = await characterService.getCharacters();
      if (requestId === charactersRequest.current) applyCharacters(list);
    } catch {
      if (requestId === charactersRequest.current) setCharactersError(true);
    } finally {
      if (requestId === charactersRequest.current) setCharactersLoading(false);
    }
  };

  useEffect(() => {
    setCharactersLoading(false);
    return subscribeSession(() => {
      if (!API_CONFIG.authToken) {
        charactersRequest.current++;
        setIsAuthenticated(false);
        setUser(EMPTY_USER_PROFILE);
        setCurrentPlan('FREE');
        setCharacters([]);
        setChatRoomSettings({});
        setHiddenChatIds([]);
      }
    });
  }, []);

  const characterIdsKey = JSON.stringify(characters.map(({ id }) => id));
  useEffect(() => {
    let active = true;
    const characterIds: CharacterId[] = JSON.parse(characterIdsKey);
    Promise.all(characterIds.map(async (id) => {
      const key = backgroundStorageKey(user.id, id);
      const uri = await AsyncStorage.getItem(key);
      return [id, uri && new File(uri).exists ? uri : null] as const;
    })).then((saved) => {
      if (!active) return;
      setChatRoomSettings((previous) => {
        const next = { ...previous };
        saved.forEach(([id, uri]) => {
          if (next[id]) next[id] = { ...next[id], backgroundImageUri: uri };
        });
        return next;
      });
    }).catch(() => {});
    return () => { active = false; };
  }, [characterIdsKey, user.id]);

  const applySession = (session: AuthSession) => {
    if (session.user) setUser(session.user);
    setCurrentPlan(session.user?.membershipTier || 'FREE');
    setIsAuthenticated(true);
    void loadCharacters();
    // 로그인·회원가입·자동 로그인 모두 여기를 지난다. 이 기기로 선제발화 알림을 받도록 FCM 토큰을 등록한다 (S15P31C109-280)
    void pushService.register();
  };

  // 자동 로그인: 기기에 저장된 Refresh Token이 있으면 로그인 화면 없이 바로 들어간다.
  useEffect(() => {
    let active = true;
    authService.restoreSession()
      .then((session) => { if (active && session) applySession(session); })
      .catch(() => {})
      .finally(() => { if (active) setIsRestoringSession(false); });
    return () => { active = false; };
  }, []); // 앱을 켤 때 한 번만 실행한다.

  const login = async (email: string, pass: string) => {
    applySession(await authService.login({ email, password: pass }));
  };

  const register = async (email: string, pass: string, name: string, details: RegistrationDetails) => {
    applySession(await authService.register({ email, password: pass, name, ...details }));
  };

  const logout = async () => {
    // 로그아웃 뒤에는 이 기기로 알림이 오면 안 된다. 토큰 삭제는 로그인 상태에서만 할 수 있어 먼저 한다 (실패해도 진행)
    await pushService.unregister();
    try { await authService.logout(); }
    finally {
      charactersRequest.current++;
      setIsAuthenticated(false);
      setUser(EMPTY_USER_PROFILE);
      setCurrentPlan('FREE');
      setCharacters([]);
      setChatRoomSettings({});
      setHiddenChatIds([]);
    }
  };

  const updateUserProfile = async (params: UpdateProfileParams) => {
    const version = getSessionVersion();
    const updated = await profileService.updateProfile(params);
    if (version === getSessionVersion()) setUser(updated);
  };

  const markCharacterRead = (characterId: CharacterId, messageId?: string) => {
    if (!messageId) return;
    const version = getSessionVersion();
    void chatService.markRead(characterId, messageId).then((unreadCount) => {
      if (version === getSessionVersion()) setCharacters((previous) => previous.map((character) =>
        character.id === characterId ? { ...character, unreadCount } : character));
    }).catch(() => {});
  };

  const refreshCharacters = async () => {
    await loadCharacters();
  };

  // 조용한 새로고침 (S15P31C109-360): 관리자가 바꾼 사진이 다시 로그인하지 않아도 보이도록 화면 전환·앱 복귀 때 부른다
  // loadCharacters와 달리 로딩 화면을 띄우지 않고, 실패하면 예전 목록을 그대로 둔다
  // 그사이 로그아웃·새 로그인으로 목록 요청이 바뀌었으면(charactersRequest가 달라짐) 결과를 버린다
  // 목록을 처음 받는 중이거나 이미 조용한 새로고침 중이면 다시 부르지 않는다
  const silentRefreshing = useRef(false);
  const refreshCharactersSilently = () => {
    if (silentRefreshing.current || charactersLoading || !isAuthenticated) return;
    silentRefreshing.current = true;
    const requestId = charactersRequest.current;
    characterService.getCharacters()
      .then((list) => { if (requestId === charactersRequest.current) applyCharacters(list); })
      .catch(() => {})
      .finally(() => { silentRefreshing.current = false; });
  };

  // 상세 응답에는 안 읽은 수가 없을 수 있어 목록의 값을 그대로 둔다
  const applyCharacterDetail = (detail: Character) => {
    setCharacters((previous) => previous.map((character) =>
      character.id === detail.id ? { ...detail, unreadCount: character.unreadCount } : character));
  };

  const updateChatRoomSettings = (characterId: CharacterId, patch: Partial<ChatRoomSettings>) => {
    if (patch.backgroundImageUri !== undefined) {
      const key = backgroundStorageKey(user.id, characterId);
      const save = patch.backgroundImageUri
        ? AsyncStorage.setItem(key, patch.backgroundImageUri)
        : AsyncStorage.removeItem(key);
      void save.catch(() => {});
    }
    setChatRoomSettings((prev) => ({
      ...prev,
      [characterId]: { ...prev[characterId], ...patch },
    }));
  };

  const leaveChatRoom = (characterId: CharacterId) => {
    setHiddenChatIds((prev) => prev.includes(characterId) ? prev : [...prev, characterId]);
  };

  const reopenChatRoom = (characterId: CharacterId) => {
    setHiddenChatIds((prev) => prev.filter((id) => id !== characterId));
  };

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated,
        isRestoringSession,
        characters,
        charactersLoading,
        charactersError,
        currentPlan,
        chatRoomSettings,
        hiddenChatIds,
        chatPreferences,
        chatPreferencesReady,
        updateChatPreferences,
        login,
        register,
        logout,
        updateUserProfile,
        setCurrentPlan,
        markCharacterRead,
        refreshCharacters,
        refreshCharactersSilently,
        applyCharacterDetail,
        updateChatRoomSettings,
        leaveChatRoom,
        reopenChatRoom,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = (): AppContextType => {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
};
