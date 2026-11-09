import { apiRequest } from './apiClient';
import { invalidResponse, record } from './apiValidation';

/**
 * 알림 설정 (GET·PATCH /members/me/notification-settings, S15P31C109-280)
 * - pushEnabled: "새 메시지 수신 알림". 끄면 캐릭터 메시지는 그대로 오고 푸시만 오지 않는다
 * - proactiveEnabled: "캐릭터 선제 발화 알림". 끄면 캐릭터가 먼저 말을 거는 메시지 자체를 만들지 않는다
 */
export interface NotificationSettings {
  pushEnabled: boolean;
  proactiveEnabled: boolean;
}

function parseSettings(value: unknown): NotificationSettings {
  const data = record(value);
  if (typeof data.pushEnabled !== 'boolean' || typeof data.proactiveEnabled !== 'boolean') return invalidResponse();
  return { pushEnabled: data.pushEnabled, proactiveEnabled: data.proactiveEnabled };
}

export const notificationSettingsService = {
  async getSettings(): Promise<NotificationSettings> {
    return parseSettings(await apiRequest('/members/me/notification-settings'));
  },
  /** 바꿀 값만 보낸다. 서버가 돌려준 전체 설정을 화면에 반영한다 */
  async updateSettings(patch: Partial<NotificationSettings>): Promise<NotificationSettings> {
    return parseSettings(await apiRequest('/members/me/notification-settings', { method: 'PATCH', json: patch }));
  },
};
