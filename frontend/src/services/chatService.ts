import type { ChatMessage, SendMessagePayload, SendMessageResult, VoiceAudioState } from '../types/chat';
import { ApiError, unsupported } from './apiClient';
import { getSessionVersion, subscribeSession } from './apiConfig';
import { chatApi } from './chatApi';

const pending = new Map<string, { version: number; payload: SendMessagePayload }>();
subscribeSession(() => pending.clear());
const key = (characterId: string, clientMessageId: string) => characterId + ':' + clientMessageId;

async function sendMessage(payload: SendMessagePayload): Promise<SendMessageResult> {
  const requestKey = key(payload.characterId, payload.clientMessageId);
  const version = getSessionVersion();
  pending.set(requestKey, { version, payload: { ...payload } });
  try {
    const result = await chatApi.sendMessageResult(payload);
    if (getSessionVersion() !== version) throw new ApiError('SESSION_CHANGED', '로그인 상태가 변경되었습니다.');
    pending.delete(requestKey);
    return result;
  } catch (error) {
    if (error instanceof ApiError && ['MESSAGE_BLOCKED', 'AI_REPLY_BLOCKED', 'SESSION_CHANGED'].includes(error.code)) pending.delete(requestKey);
    throw error;
  }
}

export const chatService = {
  ...chatApi,
  async getMessages(characterId: string): Promise<ChatMessage[]> {
    return (await chatApi.getMessagePage(characterId)).items;
  },
  sendMessage,
  async retryMessage(characterId: string, clientMessageId: string): Promise<SendMessageResult> {
    const request = pending.get(key(characterId, clientMessageId));
    if (!request || request.version !== getSessionVersion()) {
      throw new ApiError('INVALID_REQUEST', '재전송할 메시지가 없습니다. 대화를 다시 불러와주세요.');
    }
    return sendMessage(request.payload);
  },
  async requestAudioUrl(_characterId: string, _messageId: string): Promise<{ state: VoiceAudioState; url?: string }> {
    return unsupported('음성 재생은 아직 제공되지 않습니다.');
  },
  resetChat(_characterId: string): void {
    unsupported('대화 내역 초기화는 아직 제공되지 않습니다.');
  },
};
