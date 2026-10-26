import type { ImageSourcePropType } from 'react-native';
import type { CharacterId } from '../types/character';

export const characterImages: Record<CharacterId, ImageSourcePropType> = {
  ayaa: require('../../assets/characters/ayaa.png'),
  komi: require('../../assets/characters/komi.png'),
  niah: require('../../assets/characters/niah.png'),
};

export const characterMiniImages: Record<CharacterId, ImageSourcePropType> = {
  ayaa: require('../../assets/characters/ayaa-mini.png'),
  komi: require('../../assets/characters/komi-mini.png'),
  niah: require('../../assets/characters/niah-mini.png'),
};
