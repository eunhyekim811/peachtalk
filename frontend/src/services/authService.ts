import type { AuthSession, RegistrationDetails, UserProfile } from '../types/user';
import { API_CONFIG, getRefreshToken, getSessionVersion, setRefreshTokenPersister, setSessionTokens } from './apiConfig';
import { ApiError, apiRequest, parseTokens } from './apiClient';
import { record } from './apiValidation';
import { multipartRequest } from './multipart';
import { parseMember, profileService } from './profileService';
import { loadRefreshToken, saveRefreshToken } from './tokenStorage';

// 로그인·재발급·로그아웃으로 Refresh Token이 바뀔 때마다 기기 저장소에도 반영한다.
setRefreshTokenPersister((token) => { void saveRefreshToken(token); });

// 자동 로그인은 시작 화면에서 기다리므로 일반 요청(15초)보다 짧게 끊는다.
const RESTORE_TIMEOUT_MS = 8000;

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
  /**
   * 자동 로그인. 기기에 저장된 Refresh Token으로 새 토큰을 받고 내 정보를 불러온다.
   * 저장된 토큰이 없거나 서버가 거절하면 null (로그인 화면). 거절된 토큰은 기기에서 지운다.
   * 네트워크 오류·시간 초과면 토큰을 남겨 두고 null을 돌려 다음 실행 때 다시 시도한다.
   */
  async restoreSession(): Promise<AuthSession | null> {
    const startingVersion = getSessionVersion();
    const stored = await loadRefreshToken();
    if (!stored || getSessionVersion() !== startingVersion) return null;

    let tokens;
    try {
      tokens = parseTokens(await apiRequest('/auth/reissue', {
        method: 'POST', auth: false, json: { refreshToken: stored }, timeoutMs: RESTORE_TIMEOUT_MS,
      }));
    } catch (error) {
      // 그사이 사용자가 직접 로그인했으면 그 세션의 저장값을 건드리지 않는다.
      if (getSessionVersion() === startingVersion && error instanceof ApiError
        && (error.status === 401 || error.code === 'INVALID_RESPONSE')) await saveRefreshToken(null);
      return null;
    }
    if (getSessionVersion() !== startingVersion) return null;

    // 이전 토큰은 서버에서 이미 폐기됐다. 새 토큰을 바로 저장해야 다음 실행에도 쓸 수 있다.
    setSessionTokens(tokens);
    const version = getSessionVersion();
    try {
      const user = parseMember(await apiRequest('/members/me', { timeoutMs: RESTORE_TIMEOUT_MS }));
      if (getSessionVersion() !== version) return null;
      return { token: API_CONFIG.authToken, isAuthenticated: true, user };
    } catch (error) {
      if (getSessionVersion() !== version) return null;
      // 토큰이 거절되면(401) 기기 값까지 지운다. 그 밖의 실패는 저장된 새 토큰을 남기고 메모리 세션만 지운다.
      const rejected = error instanceof ApiError && error.status === 401;
      setSessionTokens(null, { persist: rejected });
      return null;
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
