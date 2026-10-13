import { UserProfile } from '../types/user';
import { DEFAULT_USER_PROFILE } from '../mocks/user';
import { API_CONFIG } from './apiConfig';

export interface UpdateProfileParams {
  name?: string;
  statusMessage?: string;
  birthday?: string;
  avatarPlaceholderColor?: string;
  avatarBgColor?: string;
}

export interface ProfileService {
  getProfile(): Promise<UserProfile>;
  updateProfile(params: UpdateProfileParams): Promise<UserProfile>;
}

class MockProfileService implements ProfileService {
  private profile: UserProfile = { ...DEFAULT_USER_PROFILE };

  async getProfile(): Promise<UserProfile> {
    if (!API_CONFIG.useMock) {
      // [Spring Boot 연동 시]
      // const res = await fetch(`${API_CONFIG.baseUrl}/users/profile`, { headers: getHeaders() });
      // return await res.json();
    }
    await new Promise((res) => setTimeout(res, 150));
    return { ...this.profile };
  }

  async updateProfile(params: UpdateProfileParams): Promise<UserProfile> {
    await new Promise((res) => setTimeout(res, 350));

    this.profile = {
      ...this.profile,
      ...(params.name ? { name: params.name } : {}),
      ...(params.statusMessage !== undefined ? { statusMessage: params.statusMessage } : {}),
      ...(params.birthday !== undefined ? { birthday: params.birthday } : {}),
      ...(params.avatarPlaceholderColor ? { avatarPlaceholderColor: params.avatarPlaceholderColor } : {}),
      ...(params.avatarBgColor ? { avatarBgColor: params.avatarBgColor } : {}),
    };

    return { ...this.profile };
  }
}

export const profileService: ProfileService = new MockProfileService();
