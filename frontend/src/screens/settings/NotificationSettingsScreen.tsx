import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { AppHeader } from '../../components/common/AppHeader';
import { SettingsRow } from '../../components/common/SettingsRow';
import { SectionCard } from '../../components/common/SectionCard';
import { useNavigation } from '../../navigation/NavigationContext';
import { Text } from '../../components/common/AppText';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { useNotificationSettings } from '../../state/useNotificationSettings';

export const NotificationSettingsScreen: React.FC = () => {
  const navigation = useNavigation();

  const notifications = useNotificationSettings();

  return (
    <View style={styles.container}>
      <AppHeader
        title="알림 설정"
        onBack={() => navigation.goBack()}
        backgroundColor={colors.membershipBackground}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {notifications.error && <View style={styles.loadError}>
          <Text accessibilityRole="alert">{notifications.error}</Text>
          <PrimaryButton title="다시 불러오기" variant="secondary" size="sm" onPress={notifications.retry} />
        </View>}
        <SectionCard title="팬채팅 알림">
          <SettingsRow
            label="새 메시지 수신 알림"
            subLabel="캐릭터가 보낸 새 메시지를 푸시로 수신합니다"
            hasSwitch
            switchValue={notifications.settings?.pushEnabled ?? false}
            onSwitchChange={(pushEnabled) => { void notifications.updateSettings({ pushEnabled }); }}
            disabled={!notifications.ready}
          />
          <SettingsRow
            label="캐릭터 선제 발화 알림"
            subLabel="캐릭터가 먼저 메시지를 보내는 기능을 설정합니다"
            hasSwitch
            switchValue={notifications.settings?.proactiveEnabled ?? false}
            onSwitchChange={(proactiveEnabled) => { void notifications.updateSettings({ proactiveEnabled }); }}
            disabled={!notifications.ready}
            borderBottom={false}
          />
        </SectionCard>

        <SectionCard title="이벤트 및 시간대">
          <SettingsRow
            label="야간 에티켓 시간 수신 제한"
            subLabel="준비 중"
            hasSwitch
            switchValue={false}
            disabled
          />
          <SettingsRow
            label="이벤트 및 마케팅 알림"
            subLabel="준비 중"
            hasSwitch
            switchValue={false}
            disabled
            borderBottom={false}
          />
        </SectionCard>

        <SectionCard title="알림음">
          <SettingsRow label="알림음 선택" subLabel="앱 내 알림음 선택 기능은 준비 중입니다"
            showChevron={false} disabled borderBottom={false} />
        </SectionCard>

      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.membershipBackground,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  loadError: { padding: spacing.lg, gap: spacing.sm },
});

export default NotificationSettingsScreen;
