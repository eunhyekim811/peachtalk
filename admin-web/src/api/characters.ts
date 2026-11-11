import { api } from './client'

// 관리자 캐릭터 API (S15P31C109-339, 신규 등록·그룹 357). 메인 API의 /api/admin/characters, /api/admin/character-groups

// 목록용. 긴 페르소나 본문은 들어 있지 않다
export type CharacterSummary = {
  id: number
  code: string
  groupName: string | null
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
  groupId: number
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

// 신규 등록 요청. 수정과 달리 소속 그룹과 코드를 함께 보낸다 (둘 다 등록 뒤에는 바꿀 수 없다)
export type CharacterCreate = Required<CharacterUpdate> & {
  groupId: number
  code: string
}

// 캐릭터 그룹. context(그룹 배경)는 AI 대화 때 그 그룹 캐릭터의 페르소나 앞에 붙는다
export type CharacterGroup = {
  id: number
  code: string
  name: string
  context: string
}

export type CharacterGroupCreate = Omit<CharacterGroup, 'id'>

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

export function createCharacter(body: CharacterCreate): Promise<CharacterDetail> {
  return api<CharacterDetail>('/admin/characters', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function listCharacterGroups(): Promise<CharacterGroup[]> {
  return api<CharacterGroup[]>('/admin/character-groups')
}

export function createCharacterGroup(body: CharacterGroupCreate): Promise<CharacterGroup> {
  return api<CharacterGroup>('/admin/character-groups', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}
