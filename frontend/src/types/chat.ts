import { CharacterId } from './character';
import type { Photocard } from './photocard';

export type MessageSender = 'user' | 'ai';

export type MessageDeliveryStatus = 'sending' | 'sent' | 'failed';

export type VoiceAudioState = 'none' | 'generating' | 'ready' | 'failed';

// 음성 재생 소스 (S15P31C109-328). expo-audio의 AudioSource 객체 형태 그대로 넘긴다
// 서버 음성 파일 API(VOICE-3)는 로그인이 필요해서 Authorization 헤더를 함께 보낸다
export interface VoiceAudioSource {
  uri: string;
  headers?: Record<string, string>;
}

export interface ChatMessage {
  id: string;                         // 고유 messageId (검색 및 이동 기준)
  characterId: CharacterId;           // 캐릭터 식별자 (ayaa | komi | niah)
  sender: MessageSender;              // 'ai' 또는 'user'
  text: string;                       // 메시지 본문
  emotion?: 'neutral' | 'happy' | 'shy' | 'worried' | 'surprised' | null;
  createdAt: string;                  // ISO 8601 타임스탬프
  status: MessageDeliveryStatus;       // 전송 상태
  voiceState: VoiceAudioState;        // 음성 준비/재생 가능 상태
  voiceUrl?: string | null;           // S3 mp3 URL (추후 연동)
  audioDurationSec?: number;          // 음성 길이 (초)
}

export interface ChatSession {
  characterId: CharacterId;
  lastMessage?: ChatMessage;
  unreadCount: number;
  updatedAt: string;
}

export interface SendMessagePayload {
  characterId: CharacterId;
  text: string;
  clientMessageId: string;
}

export interface MessagePage {
  items: ChatMessage[];
  nextCursor: string | null;
}
export interface MessageContext extends MessagePage {
  previousCursor: string | null;
}
export interface SendMessageResult {
  clientMessageId: string;
  userMessage: ChatMessage;
  aiMessage: ChatMessage;
  // 이번 답변까지 반영한 오늘 남은 대화 횟수 (S15P31C109-222·292). 서버가 보내지 않으면 null
  remainingQuota: number | null;
  // 이번 답변으로 얻은 포토카드 (S15P31C109-380·382). 대화 50번마다 한 장. 얻지 못했으면 null
  acquiredPhotocard: Photocard | null;
}
