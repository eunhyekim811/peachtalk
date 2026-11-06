import { CharacterId } from './character';

export type MessageSender = 'user' | 'ai';

export type MessageDeliveryStatus = 'sending' | 'sent' | 'failed';

export type VoiceAudioState = 'none' | 'generating' | 'ready' | 'failed';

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
}
