import type { ImageSourcePropType } from 'react-native';
import type { CharacterId } from '../types/character';

export const characterImages: Record<CharacterId, ImageSourcePropType> = {
  aya: require('../../assets/characters/aya.png'),
  komi: require('../../assets/characters/komi.png'),
  nia: require('../../assets/characters/nia.png'),
};
