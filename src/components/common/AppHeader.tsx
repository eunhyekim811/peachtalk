import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Icon, IconName } from './Icon';

interface HeaderAction {
  icon?: IconName;
  text?: string;
  onPress: () => void;
  color?: string;
  accessibilityLabel?: string;
}

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  rightActions?: HeaderAction[];
  backgroundColor?: string;
  textColor?: string;
  transparent?: boolean;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightActions = [],
  backgroundColor = colors.background,
  textColor = colors.textPrimary,
  transparent = false,
}) => {
  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: transparent ? 'transparent' : backgroundColor,
          borderBottomColor: transparent ? 'transparent' : colors.borderLight,
        },
      ]}
    >
      <View style={styles.leftContainer}>
        {onBack && (
          <TouchableOpacity
            style={styles.iconButton}
            onPress={onBack}
            activeOpacity={0.7}
            accessibilityLabel="뒤로가기"
            accessibilityRole="button"
          >
            <Icon name="back" size={24} color={textColor} />
          </TouchableOpacity>
        )}
        {title && (
          <View style={styles.titleContainer}>
            <Text
              style={[styles.title, { color: textColor }]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {subtitle && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
        )}
      </View>

      <View style={styles.rightContainer}>
        {rightActions.map((action, idx) => (
          <TouchableOpacity
            key={idx}
            style={styles.actionButton}
            onPress={action.onPress}
            activeOpacity={0.7}
            accessibilityLabel={action.accessibilityLabel || action.text || '동작'}
            accessibilityRole="button"
          >
            {action.icon && (
              <Icon
                name={action.icon}
                size={22}
                color={action.color || textColor}
              />
            )}
            {action.text && (
              <Text
                style={[
                  styles.actionText,
                  { color: action.color || colors.peachPrimary },
                ]}
              >
                {action.text}
              </Text>
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconButton: {
    padding: spacing.xs,
    marginRight: spacing.sm,
    marginLeft: -spacing.xs,
  },
  titleContainer: {
    justifyContent: 'center',
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: fontSize.caption,
    color: colors.textSecondary,
    marginTop: 1,
  },
  rightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    padding: spacing.xs,
    marginLeft: spacing.sm,
  },
  actionText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
});

export default AppHeader;
