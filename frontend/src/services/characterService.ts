import { Character, CharacterId } from '../types/character';
import { CHARACTER_LIST, MOCK_CHARACTERS } from '../mocks/characters';
import { API_CONFIG } from './apiConfig';

export interface CharacterService {
  getCharacters(): Promise<Character[]>;
  getCharacterById(id: CharacterId): Promise<Character | null>;
}

class MockCharacterService implements CharacterService {
  async getCharacters(): Promise<Character[]> {
    if (!API_CONFIG.useMock) {
      // [Spring Boot 연동 시]
      // const res = await fetch(`${API_CONFIG.baseUrl}/characters`, { headers: getHeaders() });
      // return await res.json();
    }

    await new Promise((res) => setTimeout(res, 200));
    return [...CHARACTER_LIST];
  }

  async getCharacterById(id: CharacterId): Promise<Character | null> {
    if (!API_CONFIG.useMock) {
      // [Spring Boot 연동 시]
      // const res = await fetch(`${API_CONFIG.baseUrl}/characters/${id}`, { headers: getHeaders() });
      // return await res.json();
    }

    await new Promise((res) => setTimeout(res, 150));
    return MOCK_CHARACTERS[id] || null;
  }
}

export const characterService: CharacterService = new MockCharacterService();
