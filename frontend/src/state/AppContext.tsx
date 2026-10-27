import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { UserProfile } from '../types/user';
import { Character, CharacterId } from '../types/character';
import { ChatRoomSettings, ChatRoomSettingsMap } from '../types/chatRoomSettings';
import { PlanTier } from '../types/subscription';
import { authService } from '../services/authService';
import { characterService } from '../services/characterService';
import { profileService, UpdateProfileParams } from '../services/profileService';
import { DEFAULT_USER_PROFILE } from '../mocks/user';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { colors } from '../theme/colors';

const backgroundStorageKey = (characterId: CharacterId) => `chat-background-${characterId}`;
const LEGACY_BACKGROUND_STORAGE_KEYS: Partial<Record<CharacterId, string>> = {
  ayaa: 'chat-background-aya',
  niah: 'chat-background-nia',
};

interface AppContextType {
  user: UserProfile;
  isAuthenticated: boolean;
  characters: Character[];
  charactersLoading: boolean;
  charactersError: boolean;
  currentPlan: PlanTier;
  chatRoomSettings: ChatRoomSettingsMap;
  hiddenChatIds: CharacterId[];
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (params: UpdateProfileParams) => Promise<void>;
  setCurrentPlan: (plan: PlanTier) => void;
  markCharacterRead: (characterId: CharacterId) => void;
  refreshCharacters: () => Promise<void>;
  updateChatRoomSettings: (characterId: CharacterId, patch: Partial<ChatRoomSettings>) => void;
  leaveChatRoom: (characterId: CharacterId) => void;
  reopenChatRoom: (characterId: CharacterId) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [charactersLoading, setCharactersLoading] = useState(true);
  const [charactersError, setCharactersError] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<PlanTier>('PRO');
  const [chatRoomSettings, setChatRoomSettings] = useState<ChatRoomSettingsMap>({});
  const [hiddenChatIds, setHiddenChatIds] = useState<CharacterId[]>([]);
  const charactersRequest = useRef(0);

  const applyCharacters = (list: Character[]) => {
    setChatRoomSettings((previous) => Object.fromEntries(list.map(({ id, name }) => [id, Object.prototype.hasOwnProperty.call(previous, id) ? previous[id] : {
      roomName: `${name}와의 하루`, nicknameEnabled: false, nickname: '',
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
    // 초기 프로필 및 캐릭터 로드
    void loadCharacters();
    profileService.getProfile().then(setUser);
  }, []);

  const characterIdsKey = JSON.stringify(characters.map(({ id }) => id));
  useEffect(() => {
    let active = true;
    const characterIds: CharacterId[] = JSON.parse(characterIdsKey);
    Promise.all(characterIds.map(async (id) => {
      const key = backgroundStorageKey(id);
      let uri = await AsyncStorage.getItem(key);
      // 이전 캐릭터 코드로 저장한 배경 사진은 새 저장 키로 한 번 이관한다.
      const legacyKey = LEGACY_BACKGROUND_STORAGE_KEYS[id];
      if (legacyKey && uri === null) {
        const legacyUri = await AsyncStorage.getItem(legacyKey);
        if (legacyUri) {
          await AsyncStorage.setItem(key, legacyUri);
          await AsyncStorage.removeItem(legacyKey);
          uri = legacyUri;
        }
      }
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
  }, [characterIdsKey]);

  const login = async (email: string, pass: string) => {
    const session = await authService.login({ email, password: pass });
    if (session.user) setUser(session.user);
    setIsAuthenticated(true);
    void loadCharacters();
  };

  const register = async (email: string, pass: string, name: string) => {
    const session = await authService.register({ email, password: pass, name });
    if (session.user) setUser(session.user);
    setIsAuthenticated(true);
    void loadCharacters();
  };

  const logout = async () => {
    await authService.logout();
    setIsAuthenticated(false);
  };

  const updateUserProfile = async (params: UpdateProfileParams) => {
    const updated = await profileService.updateProfile(params);
    setUser(updated);
  };

  const markCharacterRead = (characterId: CharacterId) => {
    setCharacters((prev) =>
      prev.map((c) => (c.id === characterId ? { ...c, unreadCount: 0 } : c))
    );
  };

  const refreshCharacters = async () => {
    await loadCharacters();
  };

  const updateChatRoomSettings = (characterId: CharacterId, patch: Partial<ChatRoomSettings>) => {
    if (patch.backgroundImageUri !== undefined) {
      const key = backgroundStorageKey(characterId);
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
        characters,
        charactersLoading,
        charactersError,
        currentPlan,
        chatRoomSettings,
        hiddenChatIds,
        login,
        register,
        logout,
        updateUserProfile,
        setCurrentPlan,
        markCharacterRead,
        refreshCharacters,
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
