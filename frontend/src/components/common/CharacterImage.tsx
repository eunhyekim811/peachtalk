import { Text } from './AppText';
import React, { useState } from 'react';
import { Image, ImageResizeMode, ImageSourcePropType, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import type { Character } from '../../types/character';
import { colors } from '../../theme/colors';

interface CharacterImageProps {
  character: Character;
  style?: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
  imageScale?: number;
  accessibilityLabel?: string;
  fallbackSource?: ImageSourcePropType;
}

// 프로필·채널·시네마 화면에서 공유한다.
export const CharacterImage: React.FC<CharacterImageProps> = ({ character, style, resizeMode = 'cover', imageScale = 1, accessibilityLabel, fallbackSource }) => {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const [failedFallback, setFailedFallback] = useState<ImageSourcePropType | null>(null);
  const imageUrl = character.profileImageUrl;
  const remoteSource = imageUrl && imageUrl !== failedSource ? { uri: imageUrl } : undefined;
  const localSource = fallbackSource !== failedFallback ? fallbackSource : undefined;
  const source = remoteSource ?? localSource;

  return (
    <View style={[styles.container, style]} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel || `${character.name} 대표 사진`}>
      {source ? (
        <Image source={source} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', transform: [{ scale: imageScale }] }]} resizeMode={resizeMode} accessible={false}
          onError={() => {
            if (remoteSource) setFailedSource(remoteSource.uri);
            else setFailedFallback(fallbackSource ?? null);
          }} />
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
