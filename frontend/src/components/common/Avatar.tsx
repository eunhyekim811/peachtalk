import { Text } from './AppText';
import React, { useState } from 'react';
import { View, StyleSheet, Image, ImageSourcePropType } from 'react-native';
import { colors } from '../../theme/colors';
import { Icon } from './Icon';

interface AvatarProps {
  size?: number;
  name?: string;
  imageUrl?: string | null;
  imageSource?: ImageSourcePropType;
  backgroundColor?: string;
  textColor?: string;
  showBadge?: boolean;
  badgeCount?: number;
  isUserPlaceholder?: boolean;
}

export const Avatar: React.FC<AvatarProps> = ({
  size = 48,
  name = '',
  imageUrl = null,
  imageSource,
  backgroundColor = colors.backgroundTertiary,
  textColor = colors.textPrimary,
  showBadge = false,
  badgeCount = 0,
  isUserPlaceholder = false,
}) => {
  const borderRadius = size / 2;
  const initial = name ? name.trim().charAt(0).toUpperCase() : '';
  const sourceKey = imageSource || imageUrl;
  const [failedSource, setFailedSource] = useState<typeof sourceKey>(null);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius,
            backgroundColor: backgroundColor || colors.backgroundTertiary,
          },
        ]}
      >
        {sourceKey && sourceKey !== failedSource ? (
          <Image
            source={imageSource || { uri: imageUrl! }}
            style={{ width: size, height: size, borderRadius }}
            resizeMode="cover"
            onError={() => setFailedSource(sourceKey)}
          />
        ) : isUserPlaceholder ? (
          <Icon name="user" size={size * 0.52} color="#FFFFFF" strokeWidth={1.8} />
        ) : (
          <Text
            style={[
              styles.initialText,
              {
                fontSize: size * 0.4,
                color: textColor || colors.textPrimary,
              },
            ]}
          >
            {initial}
          </Text>
        )}
      </View>

      {showBadge && badgeCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {badgeCount > 99 ? '99+' : badgeCount}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  circle: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  initialText: {
    fontWeight: '700',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: colors.peachPrimary,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
});

export default Avatar;
