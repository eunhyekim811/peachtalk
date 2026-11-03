/**
 * 피치톡 API 환경 설정
 *
 * [시스템 구조도 원칙]
 * React Native 앱 -> HTTPS -> nginx 리버스 프록시 -> Spring Boot API (/api)
 * FastAPI(LLM/TTS) 및 결제 검증은 Spring Boot가 내부에서 통신하므로,
 * 앱 클라이언트는 오직 Spring Boot REST API 엔드포인트만 호출합니다.
 */

export interface ApiConfig {
  baseUrl: string;
  timeoutMs: number;
  authToken: string | null;
}

export const API_CONFIG: ApiConfig = {
  baseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, ''),
  timeoutMs: 15000,
  authToken: null,
};

export const setAuthToken = (token: string | null) => {
  API_CONFIG.authToken = token;
};

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

let refreshToken: string | null = null;
let sessionVersion = 0;
const sessionListeners = new Set<() => void>();

// 토큰은 메모리에만 보관한다. 앱 재시작 시 다시 로그인한다.
export const setSessionTokens = (tokens: SessionTokens | null) => {
  sessionVersion++;
  setAuthToken(tokens?.accessToken ?? null);
  refreshToken = tokens?.refreshToken ?? null;
  sessionListeners.forEach((listener) => listener());
};
export const getRefreshToken = () => refreshToken;
export const getSessionVersion = () => sessionVersion;
export const replaceRefreshedTokens = (tokens: SessionTokens, expected: string) => {
  if (refreshToken !== expected) return false;
  setAuthToken(tokens.accessToken);
  refreshToken = tokens.refreshToken;
  return true;
};
export const subscribeSession = (listener: () => void) => {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
};

export const REGISTRATION_TERMS = [
  { termsType: 'TERMS_OF_SERVICE' as const, label: '이용약관',
    url: process.env.EXPO_PUBLIC_TERMS_URL || '', version: process.env.EXPO_PUBLIC_TERMS_VERSION || '' },
  { termsType: 'PRIVACY_POLICY' as const, label: '개인정보처리방침',
    url: process.env.EXPO_PUBLIC_PRIVACY_URL || '', version: process.env.EXPO_PUBLIC_PRIVACY_VERSION || '' },
];

export const getHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
  if (API_CONFIG.authToken) {
    headers['Authorization'] = `Bearer ${API_CONFIG.authToken}`;
  }
  return headers;
};
