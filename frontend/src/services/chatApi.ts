import type { ChatMessage, ChatSession, MessageContext, MessagePage, SendMessagePayload, SendMessageResult } from '../types/chat';
import { ApiError, apiRequest } from './apiClient';
import { cursor, id, invalidResponse, record, string } from './apiValidation';
import { assistantText } from '../utils/assistantText';

const roomPath = (characterId: string) => `/chats/${id(characterId)}`;

export function parseMessage(value: unknown): ChatMessage {
  const data = record(value);
  if (!['user', 'ai'].includes(string(data.sender)) || data.status !== 'sent' || data.voiceState !== 'none') return invalidResponse();
  const emotion = data.emotion;
  const display = data.sender === 'ai' ? assistantText(string(data.text)) : { text: string(data.text) };
  if (emotion != null && !['neutral', 'happy', 'shy', 'worried', 'surprised'].includes(string(emotion))) return invalidResponse();
  return {
    id: id(data.id), characterId: id(data.characterId), sender: data.sender as ChatMessage['sender'],
    text: display.text, createdAt: string(data.createdAt), status: 'sent', voiceState: 'none',
    emotion: emotion as ChatMessage['emotion'],
  };
}

function parsePage(value: unknown, characterId?: string): MessagePage {
  const data = record(value);
  if (!Array.isArray(data.items)) return invalidResponse();
  const items = data.items.map(parseMessage);
  if (characterId && items.some((message) => message.characterId !== characterId)) return invalidResponse();
  return { items, nextCursor: cursor(data.nextCursor) };
}

function parseSession(value: unknown): ChatSession {
  const data = record(value);
  if (typeof data.unreadCount !== 'number' || !Number.isSafeInteger(data.unreadCount) || data.unreadCount < 0) return invalidResponse();
  return { characterId: id(data.characterId), lastMessage: data.lastMessage == null ? undefined : parseMessage(data.lastMessage),
    unreadCount: data.unreadCount, updatedAt: string(data.updatedAt) };
}

export interface HistoryQuery { cursor?: string; after?: string; limit?: number; signal?: AbortSignal }

function queryString(options: HistoryQuery & { q?: string }) {
  if (options.cursor !== undefined && options.after !== undefined) throw new ApiError('INVALID_REQUEST', '이전·이후 대화는 따로 조회해주세요.');
  if (options.limit !== undefined && (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > 50)) {
    throw new ApiError('INVALID_REQUEST', '조회 개수는 1~50개여야 합니다.');
  }
  const entries: string[] = [];
  if (options.q !== undefined) entries.push(`q=${encodeURIComponent(options.q)}`);
  if (options.cursor !== undefined) entries.push(`cursor=${id(options.cursor)}`);
  if (options.after !== undefined) entries.push(`after=${id(options.after)}`);
  if (options.limit !== undefined) entries.push(`limit=${options.limit}`);
  return entries.length ? '?' + entries.join('&') : '';
}

export const chatApi = {
  async getChats(): Promise<ChatSession[]> {
    const data = await apiRequest<unknown>('/chats');
    return Array.isArray(data) ? data.map(parseSession) : invalidResponse();
  },
  async openChat(characterId: string): Promise<ChatSession> {
    return parseSession(await apiRequest(roomPath(characterId), { method: 'POST' }));
  },
  async getMessagePage(characterId: string, options: HistoryQuery = {}): Promise<MessagePage> {
    return parsePage(await apiRequest(roomPath(characterId) + '/messages' + queryString(options), { signal: options.signal }), characterId);
  },
  async searchMessages(characterId: string, q: string, options: Omit<HistoryQuery, 'after'> = {}): Promise<MessagePage> {
    if (!q.trim()) throw new ApiError('INVALID_REQUEST', '검색어를 입력해주세요.');
    // 서버의 최신순 결과를 그대로 유지한다.
    return parsePage(await apiRequest(roomPath(characterId) + '/messages/search' + queryString({ ...options, q: q.trim() }), { signal: options.signal }), characterId);
  },
  async getMessageContext(characterId: string, messageId: string, limit?: number, signal?: AbortSignal): Promise<MessageContext> {
    const data = record(await apiRequest(roomPath(characterId) + `/messages/${id(messageId)}/context` + queryString({ limit }), { signal }));
    const page = parsePage(data, characterId);
    if (!page.items.some((message) => message.id === messageId)) return invalidResponse();
    return { ...page, previousCursor: cursor(data.previousCursor) };
  },
  async markRead(characterId: string, messageId: string): Promise<number> {
    const data = record(await apiRequest(roomPath(characterId) + '/read', { method: 'PATCH', json: { lastReadMessageId: id(messageId) } }));
    return typeof data.unreadCount === 'number' && Number.isSafeInteger(data.unreadCount) && data.unreadCount >= 0
      ? data.unreadCount : invalidResponse();
  },
  async sendMessageResult(payload: SendMessagePayload): Promise<SendMessageResult> {
    if (!payload.text.trim() || payload.text.length > 500 || !payload.clientMessageId || payload.clientMessageId.length > 100) {
      throw new ApiError('INVALID_REQUEST', '메시지와 메시지 ID를 확인해주세요. 메시지는 500자까지 보낼 수 있습니다.');
    }
    const data = record(await apiRequest(roomPath(payload.characterId) + '/messages', {
      method: 'POST', json: { text: payload.text, clientMessageId: payload.clientMessageId }, timeoutMs: 45000,
    }));
    // remainingQuota: 오늘 남은 대화 횟수 (S15P31C109-292). 없으면 null로 두고 화면은 기존 값을 유지한다
    const quota = data.remainingQuota;
    if (quota !== undefined && quota !== null && !(typeof quota === 'number' && Number.isSafeInteger(quota) && quota >= 0)) return invalidResponse();
    const result = { clientMessageId: string(data.clientMessageId), userMessage: parseMessage(data.userMessage), aiMessage: parseMessage(data.aiMessage),
      remainingQuota: typeof quota === 'number' ? quota : null };
    if (result.clientMessageId !== payload.clientMessageId || result.userMessage.sender !== 'user' || result.aiMessage.sender !== 'ai'
      || result.userMessage.characterId !== payload.characterId || result.aiMessage.characterId !== payload.characterId) return invalidResponse();
    return result;
  },
};
