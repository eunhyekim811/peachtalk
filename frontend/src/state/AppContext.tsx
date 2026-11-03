import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { EMPTY_USER_PROFILE, type RegistrationDetails, type UserProfile } from '../types/user';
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

const backgroundStorageKey = (memberId: string, characterId: CharacterId) => `chat-background-${memberId}-${characterId}`;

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
  register: (email: string, pass: string, name: string, details: RegistrationDetails) => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (params: UpdateProfileParams) => Promise<void>;
  setCurrentPlan: (plan: PlanTier) => void;
  markCharacterRead: (characterId: CharacterId, messageId?: string) => void;
  refreshCharacters: () => Promise<void>;
  updateChatRoomSettings: (characterId: CharacterId, patch: Partial<ChatRoomSettings>) => void;
  leaveChatRoom: (characterId: CharacterId) => void;
  reopenChatRoom: (characterId: CharacterId) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile>(EMPTY_USER_PROFILE);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [charactersLoading, setCharactersLoading] = useState(true);
  const [charactersError, setCharactersError] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<PlanTier>('FREE');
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

  const login = async (email: string, pass: string) => {
    const session = await authService.login({ email, password: pass });
    if (session.user) setUser(session.user);
    setCurrentPlan(session.user?.membershipTier || 'FREE');
    setIsAuthenticated(true);
    void loadCharacters();
  };

  const register = async (email: string, pass: string, name: string, details: RegistrationDetails) => {
    const session = await authService.register({ email, password: pass, name, ...details });
    if (session.user) setUser(session.user);
    setCurrentPlan(session.user?.membershipTier || 'FREE');
    setIsAuthenticated(true);
    void loadCharacters();
  };

  const logout = async () => {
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
