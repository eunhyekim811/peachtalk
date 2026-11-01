import type { ImageSourcePropType } from 'react-native';
import type { CharacterId } from '../types/character';

export interface CharacterGalleryPhoto {
  id: string;
  label: string;
  source: ImageSourcePropType;
}

// API 연결 시 삭제 필요: 시작 — 서버 갤러리 연동 전까지 기존 로컬 사진을 재사용한다.
import { characterImages } from './characterImages';

export function getCharacterGallery(characterId: CharacterId): CharacterGalleryPhoto[] {
  const photos: CharacterGalleryPhoto[] = [];
  const representative = Object.prototype.hasOwnProperty.call(characterImages, characterId) ? characterImages[characterId] : undefined;
  if (representative) photos.push({ id: 'profile', label: '대표', source: representative });
  // 소개 페이지에는 대표 사진만 노출한다. 표정 이미지는 시네마 화면에서 사용한다.
  return photos;
}
// API 연결 시 삭제 필요: 끝
