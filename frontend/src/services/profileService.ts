import { UserProfile } from '../types/user';
import { DEFAULT_USER_PROFILE } from '../mocks/user';
import { API_CONFIG } from './apiConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface UpdateProfileParams {
  name?: string;
  statusMessage?: string;
  birthday?: string;
  avatarPlaceholderColor?: string;
  avatarBgColor?: string;
  avatarImageUri?: string | null;
  backgroundImageUri?: string | null;
}

export interface ProfileService {
  getProfile(): Promise<UserProfile>;
  updateProfile(params: UpdateProfileParams): Promise<UserProfile>;
}

class MockProfileService implements ProfileService {
  private profile: UserProfile = { ...DEFAULT_USER_PROFILE };
  private loadPromise: Promise<void> | null = null;

  private loadSavedProfile(): Promise<void> {
    if (!this.loadPromise) {
      this.loadPromise = AsyncStorage.getItem('mock-user-profile').then((saved) => {
        if (saved) this.profile = { ...DEFAULT_USER_PROFILE, ...JSON.parse(saved) };
      }).catch(() => {});
    }
    return this.loadPromise;
  }

  async getProfile(): Promise<UserProfile> {
    await this.loadSavedProfile();
    if (!API_CONFIG.useMock) {
      // [Spring Boot 연동 시]
      // const res = await fetch(`${API_CONFIG.baseUrl}/users/profile`, { headers: getHeaders() });
      // return await res.json();
    }
    await new Promise((res) => setTimeout(res, 150));
    return { ...this.profile };
  }

  async updateProfile(params: UpdateProfileParams): Promise<UserProfile> {
    await this.loadSavedProfile();
    await new Promise((res) => setTimeout(res, 350));

    this.profile = {
      ...this.profile,
      ...(params.name ? { name: params.name } : {}),
      ...(params.statusMessage !== undefined ? { statusMessage: params.statusMessage } : {}),
      ...(params.birthday !== undefined ? { birthday: params.birthday } : {}),
      ...(params.avatarPlaceholderColor ? { avatarPlaceholderColor: params.avatarPlaceholderColor } : {}),
      ...(params.avatarBgColor ? { avatarBgColor: params.avatarBgColor } : {}),
      ...(params.avatarImageUri !== undefined ? { avatarImageUri: params.avatarImageUri } : {}),
      ...(params.backgroundImageUri !== undefined ? { backgroundImageUri: params.backgroundImageUri } : {}),
    };

    await AsyncStorage.setItem('mock-user-profile', JSON.stringify(this.profile));

    return { ...this.profile };
  }
}

export const profileService: ProfileService = new MockProfileService();
