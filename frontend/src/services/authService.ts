import type { AuthSession, RegistrationDetails, UserProfile } from '../types/user';
import { API_CONFIG, getRefreshToken, getSessionVersion, setSessionTokens } from './apiConfig';
import { ApiError, apiRequest, parseTokens } from './apiClient';
import { record } from './apiValidation';
import { multipartRequest } from './multipart';
import { parseMember, profileService } from './profileService';

export interface LoginParams { email: string; password: string }
export interface RegisterParams extends LoginParams, RegistrationDetails { name: string }
export interface WithdrawParams { password: string; confirmActiveSubscription?: boolean; reason?: string }

export const authService = {
  async login(params: LoginParams): Promise<AuthSession> {
    const startingVersion = getSessionVersion();
    const data = record(await apiRequest('/auth/login', { method: 'POST', auth: false, json: params }));
    if (getSessionVersion() !== startingVersion) throw new ApiError('SESSION_CHANGED', '로그인 상태가 변경되었습니다.');
    const tokens = parseTokens(data.tokens);
    setSessionTokens(tokens);
    const version = getSessionVersion();
    try {
      // 로그인 member는 요약 DTO이므로 전체 프로필은 AUTH-5로 조회한다.
      const user = await profileService.getProfile();
      if (getSessionVersion() !== version) throw new ApiError('SESSION_CHANGED', '로그인 상태가 변경되었습니다.');
      return { token: API_CONFIG.authToken, isAuthenticated: true, user };
    } catch (error) {
      if (getSessionVersion() === version) setSessionTokens(null);
      throw error;
    }
  },
  async register(params: RegisterParams): Promise<AuthSession> {
    const startingVersion = getSessionVersion();
    if (!params.birthday || !params.agreements
      || !['TERMS_OF_SERVICE', 'PRIVACY_POLICY'].every((type) =>
        params.agreements.some((agreement) => agreement.termsType === type && agreement.agreed && agreement.version.trim()))) {
      throw new ApiError('INVALID_REQUEST', '생일을 입력하고 필수 약관을 확인해주세요.');
    }
    const body = await multipartRequest({ email: params.email, password: params.password, nickname: params.name,
      birthday: params.birthday, agreements: params.agreements });
    const data = record(await apiRequest('/auth/signup', { method: 'POST', auth: false, body }));
    if (getSessionVersion() !== startingVersion) throw new ApiError('SESSION_CHANGED', '로그인 상태가 변경되었습니다.');
    const tokens = parseTokens(data.tokens);
    const user = parseMember(data.member);
    setSessionTokens(tokens);
    return { token: tokens.accessToken, isAuthenticated: true, user };
  },
  async logout(): Promise<void> {
    const token = getRefreshToken();
    const version = getSessionVersion();
    try {
      if (token) await apiRequest('/auth/logout', { method: 'POST', json: () => ({ refreshToken: getRefreshToken() }) });
    } finally {
      if (getSessionVersion() === version) setSessionTokens(null);
    }
  },
  async getCurrentUser(): Promise<UserProfile | null> {
    return API_CONFIG.authToken ? profileService.getProfile() : null;
  },
  async withdraw(params: WithdrawParams): Promise<void> {
    await apiRequest('/members/me/withdrawal', { method: 'POST', json: params });
    setSessionTokens(null);
  },
};
