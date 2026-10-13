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
  useMock: boolean;
  authToken: string | null;
}

export const API_CONFIG: ApiConfig = {
  // 실제 배포 시 nginx 리버스 프록시 도메인으로 교체 (초안)
  baseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || 'https://api.example.com/api',
  timeoutMs: 8000,
  useMock: true, // 로컬/Expo Go 스켈레톤 환경에서는 Mock 서비스 동작
  authToken: null,
};

export const setAuthToken = (token: string | null) => {
  API_CONFIG.authToken = token;
};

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
