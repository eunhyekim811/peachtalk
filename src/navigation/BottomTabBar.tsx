import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from '../types/navigation';
import { useApp } from '../state/AppContext';
import { colors } from '../theme/colors';
import { Icon, IconName } from '../components/common/Icon';

interface TabItemConfig {
  key: keyof MainTabParamList;
  label: string;
  icon: IconName;
}

const TABS: TabItemConfig[] = [
  { key: 'CharactersTab', label: '캐릭터', icon: 'user' },
  { key: 'ChatTab', label: '채팅', icon: 'chat' },
  { key: 'MoreTab', label: '더보기', icon: 'more-vertical' },
];

export const BottomTabBar: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const { characters } = useApp();

  // 총 읽지 않은 메시지 수 계산
  const totalUnreadCount = characters.reduce((acc, c) => acc + c.unreadCount, 0);

  return (
    <View style={styles.container}>
      {TABS.map((tab) => {
        const isFocused = state.routes[state.index]?.name === tab.key;
        const color = isFocused ? colors.tabActive : colors.tabInactive;
        const hasUnread = tab.key === 'ChatTab' && totalUnreadCount > 0;

        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabButton}
            onPress={() => {
              const route = state.routes.find((item) => item.name === tab.key);
              if (!route) return;
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!isFocused && !event.defaultPrevented) navigation.navigate(tab.key);
            }}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={`${tab.label} 탭`}
          >
            <View style={styles.iconContainer}>
              <Icon
                name={tab.icon}
                size={26}
                color={color}
                strokeWidth={isFocused ? 2.2 : 1.7}
              />
              {hasUnread && (
                <View style={styles.badgeDot}>
                  <Text style={styles.badgeText}>
                    {totalUnreadCount > 9 ? '9+' : totalUnreadCount}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 64,
    flexDirection: 'row',
    backgroundColor: colors.tabBarBg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderLight,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    position: 'relative',
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: -3,
    right: -10,
    backgroundColor: colors.peachPrimary,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
});

export default BottomTabBar;
