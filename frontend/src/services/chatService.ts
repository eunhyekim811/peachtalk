import { CharacterId } from '../types/character';
import { ChatMessage, SendMessagePayload, VoiceAudioState } from '../types/chat';
import { INITIAL_MOCK_MESSAGES } from '../mocks/chats';
import { MOCK_CHARACTERS } from '../mocks/characters';
import { API_CONFIG } from './apiConfig';

export type DevScenarioType =
  | 'NORMAL'
  | 'DELAY'
  | 'SEND_FAILURE'
  | 'FILTER_WARNING'
  | 'AUDIO_FAILURE';

export interface ChatService {
  getMessages(characterId: CharacterId): Promise<ChatMessage[]>;
  sendMessage(payload: SendMessagePayload): Promise<ChatMessage>;
  retryMessage(characterId: CharacterId, messageId: string): Promise<ChatMessage>;
  requestAudioUrl(characterId: CharacterId, messageId: string): Promise<{ state: VoiceAudioState; url?: string }>;
  resetChat(characterId: CharacterId): void;
}

class MockChatService implements ChatService {
  private messages: Record<CharacterId, ChatMessage[]> = {
    ayaa: [...INITIAL_MOCK_MESSAGES.ayaa],
    komi: [...INITIAL_MOCK_MESSAGES.komi],
    niah: [...INITIAL_MOCK_MESSAGES.niah],
  };

  // 개발자 테스트용 시나리오 플래그
  public activeScenario: DevScenarioType = 'NORMAL';

  setDevScenario(scenario: DevScenarioType) {
    this.activeScenario = scenario;
  }

  getDevScenario(): DevScenarioType {
    return this.activeScenario;
  }

  async getMessages(characterId: CharacterId): Promise<ChatMessage[]> {
    if (!API_CONFIG.useMock) {
      // [Spring Boot 연동 시]
      // const res = await fetch(`${API_CONFIG.baseUrl}/chats/${characterId}/messages`, { headers: getHeaders() });
      // return await res.json();
    }

    await new Promise((res) => setTimeout(res, 200));
    return [...(this.messages[characterId] || [])];
  }

  async sendMessage(payload: SendMessagePayload): Promise<ChatMessage> {
    const { characterId, text, clientMessageId } = payload;

    // 1. 유저 메시지 저장
    const userMsg: ChatMessage = {
      id: clientMessageId,
      characterId,
      sender: 'user',
      text,
      createdAt: new Date().toISOString(),
      status: 'sent',
      voiceState: 'none',
    };

    if (!this.messages[characterId]) {
      this.messages[characterId] = [];
    }
    this.messages[characterId].push(userMsg);

    // 2. 개발 시나리오: 전송 실패
    if (this.activeScenario === 'SEND_FAILURE') {
      await new Promise((res) => setTimeout(res, 800));
      userMsg.status = 'failed';
      throw new Error('네트워크 연결이 불안정하여 메시지 전송에 실패했습니다. (Dev Scenario: 실패)');
    }

    // 3. 지연 시나리오
    const delay = this.activeScenario === 'DELAY' ? 3000 : 900;
    await new Promise((res) => setTimeout(res, delay));

    // 4. AI 답변 생성 (Mock 응답 생성 로직 - Spring Boot -> FastAPI 연동 전)
    let aiReplyText = '';
    const char = MOCK_CHARACTERS[characterId];

    if (this.activeScenario === 'FILTER_WARNING') {
      aiReplyText = '⚠️ [안내] 피치톡 가드레일 정책에 의해 일부 단어가 안전하게 정제되었습니다. 서로를 존중하는 따뜻한 대화를 부탁드려요! 🍑';
    } else {
      if (characterId === 'komi') {
        const replies = [
          `ㅎㅎ "${text}" 라고 했어? 완전 재밌다! 내일도 우리 신나게 대화하자 💖`,
          `너랑 대화하니까 비타민 충전 완료! 오늘 하루도 파이팅이야 🏃‍♀️💨`,
          `맞아맞아! 코미도 그렇게 생각해! 다음 안무 연습 때 그 생각하면서 더 열심히 출게 ✨`,
        ];
        aiReplyText = replies[Math.floor(Math.random() * replies.length)];
      } else if (characterId === 'ayaa') {
        const replies = [
          `네, 팬분의 이야기 잘 들었어요. "${text}"에 대해 저도 많이 공감돼요. 언제나 힘이 되어 드릴게요 🍵`,
          `오늘 하루도 정말 고생 많았어요. 따뜻한 밤 보내고 좋은 꿈 꿔요 ✨`,
          `언제든 이야기하고 싶을 때 편하게 말해주세요. 피치걸스가 항상 곁에 있을게요.`,
        ];
        aiReplyText = replies[Math.floor(Math.random() * replies.length)];
      } else {
        const replies = [
          `그 이야기를 들으니 새로운 선율이 떠올라요 🎶 다음 곡에 감정을 담아볼게요.`,
          `조용한 새벽에 마음을 나누어주어 고마워요. 편안한 밤 되길 바라요 🌙`,
          `음악처럼 마음에 스며드는 따뜻한 한마디네요. 기억해둘게요.`,
        ];
        aiReplyText = replies[Math.floor(Math.random() * replies.length)];
      }
    }

    const aiMsg: ChatMessage = {
      id: `msg-ai-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      characterId,
      sender: 'ai',
      text: aiReplyText,
      createdAt: new Date().toISOString(),
      status: 'sent',
      voiceState: this.activeScenario === 'AUDIO_FAILURE' ? 'failed' : 'ready',
      audioDurationSec: Math.floor(Math.random() * 4) + 3,
    };

    this.messages[characterId].push(aiMsg);
    return aiMsg;
  }

  async retryMessage(characterId: CharacterId, messageId: string): Promise<ChatMessage> {
    const list = this.messages[characterId] || [];
    const target = list.find((m) => m.id === messageId);
    if (!target) {
      throw new Error('재전송할 메시지를 찾을 수 없습니다.');
    }
    target.status = 'sent';
    return target;
  }

  async requestAudioUrl(
    characterId: CharacterId,
    messageId: string
  ): Promise<{ state: VoiceAudioState; url?: string }> {
    await new Promise((res) => setTimeout(res, 600));

    if (this.activeScenario === 'AUDIO_FAILURE') {
      return { state: 'failed' };
    }

    // 실제 환경에서는 S3 mp3 URL 반환
    return {
      state: 'ready',
      url: `https://s3.ap-northeast-2.amazonaws.com/peachtalk-audio/${characterId}/${messageId}.mp3`,
    };
  }

  resetChat(characterId: CharacterId) {
    this.messages[characterId] = [...INITIAL_MOCK_MESSAGES[characterId]];
  }
}

export const chatService = new MockChatService();
