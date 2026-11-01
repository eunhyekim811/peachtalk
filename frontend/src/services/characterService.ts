import type { Character, CharacterId, CharacterIntroduction, CharacterIntroductionSection } from '../types/character';
// API 연결 시 삭제 필요: 시작
import { CHARACTER_LIST } from '../mocks/characters';
// API 연결 시 삭제 필요: 끝
import { API_CONFIG, getHeaders } from './apiConfig';

export interface CharacterService {
  getCharacters(): Promise<Character[]>;
  getCharacterById(id: CharacterId): Promise<Character | null>;
}

const parseFacts = (value: unknown): CharacterIntroduction['details'] => Array.isArray(value)
  ? value.filter((detail): detail is CharacterIntroduction['details'][number] =>
    !!detail && typeof detail === 'object' && typeof detail.label === 'string' && !!detail.label.trim()
    && typeof detail.value === 'string' && !!detail.value.trim(),
  ).map(({ label, value }) => ({ label, value })) : [];

const parseSections = (value: unknown): CharacterIntroductionSection[] => {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  return value.flatMap((item: unknown) => {
    if (!item || typeof item !== 'object') return [];
    const data = item as Record<string, unknown>;
    if (typeof data.id !== 'string' || !data.id.trim() || ids.has(data.id)
      || typeof data.title !== 'string' || !data.title.trim()) return [];
    const paragraphs = Array.isArray(data.paragraphs)
      ? data.paragraphs.filter((text): text is string => typeof text === 'string' && !!text.trim()) : [];
    const facts = parseFacts(data.facts);
    const tags = Array.isArray(data.tags)
      ? data.tags.filter((tag): tag is string => typeof tag === 'string' && !!tag.trim()) : [];
    if (!paragraphs.length && !facts.length && !tags.length) return [];
    ids.add(data.id);
    return [{ id: data.id, title: data.title, paragraphs, facts, ...(tags.length ? { tags } : {}) }];
  });
};

const parseIntroduction = (value: unknown): CharacterIntroduction | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const data = value as Record<string, unknown>;
  if (typeof data.headline !== 'string' || !data.headline.trim()) return undefined;
  const sections = parseSections(data.sections);
  return {
    headline: data.headline,
    tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === 'string' && !!tag.trim()) : [],
    quote: typeof data.quote === 'string' ? data.quote : undefined,
    description: typeof data.description === 'string' ? data.description : undefined,
    details: parseFacts(data.details),
    ...(sections.length ? { sections } : {}),
  };
};

const parseCharacter = (value: unknown): Character => {
  if (!value || typeof value !== 'object') throw new Error('캐릭터 응답 형식이 올바르지 않습니다.');
  const data = value as Record<string, unknown>;
  // API 연결 시 복원: required에 'profileImageUrl'을 추가하고 대표·미니 URL 검증을 켠다.
  const required = ['id', 'name', 'englishName', 'role', 'shortBio', 'bio', 'themeColor'] as const;
  if (required.some((key) => typeof data[key] !== 'string') || !data.id || !data.name
    || !/^#[\da-f]{6}$/i.test(data.themeColor as string)
    // || !/^https?:\/\//i.test(data.profileImageUrl as string)
    // || (data.miniImageUrl != null && !/^https?:\/\//i.test(data.miniImageUrl as string))
  ) {
    throw new Error('캐릭터 색상을 포함한 응답 필드를 확인해주세요.');
  }
  return {
    id: data.id as string,
    name: data.name as string,
    englishName: data.englishName as string,
    role: data.role as string,
    shortBio: data.shortBio as string,
    bio: data.bio as string,
    introduction: parseIntroduction(data.introduction),
    themeColor: data.themeColor as string,
    // API 연결 시 복원
    // profileImageUrl: data.profileImageUrl as string,
    // miniImageUrl: typeof data.miniImageUrl === 'string' ? data.miniImageUrl : undefined,
    placeholderText: typeof data.placeholderText === 'string' ? data.placeholderText : data.name as string,
    unreadCount: typeof data.unreadCount === 'number' && Number.isFinite(data.unreadCount) ? Math.max(0, data.unreadCount) : 0,
    personaPromptStub: '', // 내부 프롬프트는 앱 API에서 받지 않는다.
    initialMessage: typeof data.initialMessage === 'string' ? data.initialMessage : '',
    channelPreviewText: typeof data.channelPreviewText === 'string' ? data.channelPreviewText : undefined,
  };
};

class AppCharacterService implements CharacterService {
  async getCharacters(): Promise<Character[]> {
    // API 연결 시 삭제 필요: 시작
    if (API_CONFIG.useMock) return CHARACTER_LIST.map((character) => ({ ...character }));
    // API 연결 시 삭제 필요: 끝
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);
    try {
      const response = await fetch(`${API_CONFIG.baseUrl.replace(/\/$/, '')}/characters`, {
        headers: getHeaders(), signal: controller.signal,
      });
      if (!response.ok) throw new Error(`캐릭터 정보를 불러오지 못했습니다. (${response.status})`);
      const data: unknown = await response.json();
      if (!Array.isArray(data)) throw new Error('캐릭터 목록 응답은 배열이어야 합니다.');
      const characters = data.map(parseCharacter);
      if (new Set(characters.map(({ id }) => id)).size !== characters.length) {
        throw new Error('캐릭터 목록에 중복된 ID가 있습니다.');
      }
      return characters;
    } finally {
      clearTimeout(timeout);
    }
  }

  async getCharacterById(id: CharacterId): Promise<Character | null> {
    return (await this.getCharacters()).find((character) => character.id === id) || null;
  }
}

export const characterService: CharacterService = new AppCharacterService();
