import { UserProfile, AuthSession } from '../types/user';
import { DEFAULT_USER_PROFILE } from '../mocks/user';
import { API_CONFIG, setAuthToken } from './apiConfig';

export interface LoginParams {
  email: string;
  password: string;
}

export interface RegisterParams {
  email: string;
  password: string;
  name: string;
}

export interface AuthService {
  login(params: LoginParams): Promise<AuthSession>;
  register(params: RegisterParams): Promise<AuthSession>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<UserProfile | null>;
}

class MockAuthService implements AuthService {
  private currentUser: UserProfile | null = { ...DEFAULT_USER_PROFILE };
  private token: string | null = 'mock-jwt-token-peachtalk-user';

  async login(params: LoginParams): Promise<AuthSession> {
    if (!API_CONFIG.useMock) {
      // [Spring Boot 연동 시]
      // const res = await fetch(`${API_CONFIG.baseUrl}/auth/login`, { ... });
      // return await res.json();
    }

    // 간단한 Mock 인증 처리
    await new Promise((res) => setTimeout(res, 500));

    if (!params.email || !params.password) {
      throw new Error('이메일과 비밀번호를 모두 입력해주세요.');
    }

    this.token = `mock-token-${Date.now()}`;
    setAuthToken(this.token);

    this.currentUser = {
      ...DEFAULT_USER_PROFILE,
      email: params.email,
    };

    return {
      token: this.token,
      isAuthenticated: true,
      user: this.currentUser,
    };
  }

  async register(params: RegisterParams): Promise<AuthSession> {
    await new Promise((res) => setTimeout(res, 600));

    if (!params.email.includes('@')) {
      throw new Error('올바른 이메일 형식을 입력해주세요.');
    }
    if (params.password.length < 6) {
      throw new Error('비밀번호는 최소 6자 이상이어야 합니다.');
    }

    this.token = `mock-token-${Date.now()}`;
    setAuthToken(this.token);

    this.currentUser = {
      ...DEFAULT_USER_PROFILE,
      name: params.name || 'USER',
      email: params.email,
    };

    return {
      token: this.token,
      isAuthenticated: true,
      user: this.currentUser,
    };
  }

  async logout(): Promise<void> {
    await new Promise((res) => setTimeout(res, 300));
    this.token = null;
    this.currentUser = null;
    setAuthToken(null);
  }

  async getCurrentUser(): Promise<UserProfile | null> {
    return this.currentUser;
  }
}

export const authService: AuthService = new MockAuthService();
