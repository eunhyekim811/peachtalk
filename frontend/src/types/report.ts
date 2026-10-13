import { CharacterId } from './character';

export type ReportReasonCategory =
  | 'ABUSE_HATE'          // 욕설 및 혐오
  | 'INAPPROPRIATE'       // 부적절한 표현
  | 'DANGEROUS'           // 위험한 내용
  | 'PRIVACY_LEAK'        // 개인정보 노출
  | 'PERSONA_MISMATCH'    // 캐릭터 설정 불일치
  | 'OTHER';              // 기타

export interface ReportReasonOption {
  key: ReportReasonCategory;
  label: string;
  description?: string;
}

export interface ReportMessagePayload {
  messageId: string;
  characterId: CharacterId;
  messageText: string;
  reason: ReportReasonCategory;
  details?: string;
}

export interface ReportResult {
  success: boolean;
  reportId?: string;
  message: string;
  isDuplicate?: boolean;
}
