import { Text } from './AppText';
import React, { useState } from 'react';
import { Image, ImageResizeMode, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import type { Character } from '../../types/character';
import { colors } from '../../theme/colors';

interface CharacterImageProps {
  character: Character;
  style?: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
  imageScale?: number;
  accessibilityLabel?: string;
}

// 프로필·채널·시네마 화면에서 공유한다.
export const CharacterImage: React.FC<CharacterImageProps> = ({ character, style, resizeMode = 'cover', imageScale = 1, accessibilityLabel }) => {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const imageUrl = character.profileImageUrl;

  return (
    <View style={[styles.container, style]} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel || `${character.name} 대표 사진`}>
      {imageUrl && imageUrl !== failedSource ? (
        <Image source={{ uri: imageUrl }} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', transform: [{ scale: imageScale }] }]} resizeMode={resizeMode} accessible={false} onError={() => setFailedSource(imageUrl)} />
      ) : (
        <Text style={[styles.initial, { color: character.themeColor }]}>{character.name.trim().charAt(0)}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.backgroundTertiary },
  initial: { fontSize: 32, fontWeight: '700' },
});
