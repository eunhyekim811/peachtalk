import type { CharacterImage, CharacterImages } from '../api/characters'

// 캐릭터 사진 서랍(CharacterImagesDrawer)의 화면 안 편집 규칙 (S15P31C109-360)
// 순서 바꾸기·지우기는 화면에서만 바꿔 두고 "사진 저장" 때 사진 정리 API로 한 번에 보낸다

export const MAX_FILE_BYTES = 5 * 1024 * 1024 // 서버 한도와 같다 (넘으면 413)
const ALLOWED_TYPES = ['image/png', 'image/jpeg']

// index 자리의 사진을 delta만큼(-1 앞으로, +1 뒤로) 옮긴 새 목록. 끝을 넘으면 그대로
export function moveImage(list: CharacterImage[], index: number, delta: number): CharacterImage[] {
  const target = index + delta
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) {
    return list
  }
  const next = [...list]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

// 저장된 상태와 화면의 상태가 다른지 (갤러리 순서·구성, 배경 유무)
export function isChanged(saved: CharacterImages, edited: CharacterImages): boolean {
  const savedIds = saved.galleryImages.map((image) => image.id).join(',')
  const editedIds = edited.galleryImages.map((image) => image.id).join(',')
  return savedIds !== editedIds || (saved.backgroundImage?.id ?? null) !== (edited.backgroundImage?.id ?? null)
}

// 올리기 전에 화면에서 먼저 거른다. 통과하면 null (최종 판단은 서버가 파일 내용으로 한다)
export function checkFile(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return 'jpg·png 파일만 올릴 수 있습니다.'
  }
  if (file.size > MAX_FILE_BYTES) {
    return '5MB 이하 파일만 올릴 수 있습니다.'
  }
  return null
}
