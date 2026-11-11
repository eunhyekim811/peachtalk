import { ApiError, apiRequest } from './apiClient';
import { getSessionVersion } from './apiConfig';
import { invalidResponse, record } from './apiValidation';

export interface NotificationSettings {
  pushEnabled: boolean;
  proactiveEnabled: boolean;
}

function parseSettings(value: unknown): NotificationSettings {
  const data = record(value);
  if (typeof data.pushEnabled !== 'boolean' || typeof data.proactiveEnabled !== 'boolean') return invalidResponse();
  return { pushEnabled: data.pushEnabled, proactiveEnabled: data.proactiveEnabled };
}

let pendingWrite: Promise<NotificationSettings> | null = null;

// S15P31C109-280의 회원 알림 설정 계약을 사용한다.
export const notificationService = {
  async getSettings(): Promise<NotificationSettings> {
    const session = getSessionVersion();
    await pendingWrite?.catch(() => {});
    if (getSessionVersion() !== session) throw new ApiError('SESSION_CHANGED', '로그인 상태가 변경되었습니다.');
    return parseSettings(await apiRequest('/members/me/notification-settings'));
  },
  updateSettings(patch: Partial<NotificationSettings>): Promise<NotificationSettings> {
    const session = getSessionVersion();
    const request = Promise.resolve(pendingWrite).catch(() => {}).then(async () => {
      if (getSessionVersion() !== session) throw new ApiError('SESSION_CHANGED', '로그인 상태가 변경되었습니다.');
      return parseSettings(await apiRequest('/members/me/notification-settings', { method: 'PATCH', json: patch }));
    });
    pendingWrite = request;
    void request.finally(() => { if (pendingWrite === request) pendingWrite = null; }).catch(() => {});
    return request;
  },
};
