import { api } from './client'

// 관리자 캐릭터 API (S15P31C109-339). 메인 API의 /api/admin/characters

// 목록용. 긴 페르소나 본문은 들어 있지 않다
export type CharacterSummary = {
  id: number
  code: string
  name: string
  nameEn: string
  shortBio: string
  voiceId: string | null
  personaVersion: number
  proactiveMinHours: number
  proactiveMaxHours: number
  updatedAt: string
}

export type CharacterDetail = CharacterSummary & {
  bio: string
  initialMessage: string
  channelPreviewText: string | null
  themeColor: string
  avatarBgColor: string
  profileImageUrl: string | null
  personaProfile: string
  createdAt: string
}

// 수정 요청. 보낸 값만 바뀐다. 음성 ID·말풍선 문구는 빈 문자열을 보내면 지워진다
export type CharacterUpdate = {
  name?: string
  nameEn?: string
  shortBio?: string
  bio?: string
  initialMessage?: string
  channelPreviewText?: string
  themeColor?: string
  avatarBgColor?: string
  personaProfile?: string
  voiceId?: string
  proactiveMinHours?: number
  proactiveMaxHours?: number
}

export function listCharacters(): Promise<CharacterSummary[]> {
  return api<CharacterSummary[]>('/admin/characters')
}

export function getCharacter(id: number): Promise<CharacterDetail> {
  return api<CharacterDetail>(`/admin/characters/${id}`)
}

export function updateCharacter(id: number, body: CharacterUpdate): Promise<CharacterDetail> {
  return api<CharacterDetail>(`/admin/characters/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}
