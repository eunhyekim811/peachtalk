// 이 페이지는 API 연결 필수 — 현재 backend API가 없어 기존 목업 동작을 유지한다.
import { Text } from '../../components/common/AppText';
import React, { useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { SettingsRow } from '../../components/common/SettingsRow';
import { SectionCard } from '../../components/common/SectionCard';
import { useNavigation } from '../../navigation/NavigationContext';

export const NotificationSettingsScreen: React.FC = () => {
  const navigation = useNavigation();

  const [pushEnabled, setPushEnabled] = useState(true);
  const [characterLeadEnabled, setCharacterLeadEnabled] = useState(true);
  const [marketingEnabled, setMarketingEnabled] = useState(false);
  const [nightRestriction, setNightRestriction] = useState(true);

  return (
    <View style={styles.container}>
      <AppHeader
        title="알림 설정"
        onBack={() => navigation.goBack()}
        backgroundColor={colors.backgroundSecondary}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <SectionCard title="팬채팅 알림">
          <SettingsRow
            label="새 메시지 수신 알림"
            subLabel="캐릭터가 보낸 새 메시지를 푸시로 수신합니다"
            hasSwitch
            switchValue={pushEnabled}
            onSwitchChange={setPushEnabled}
          />
          <SettingsRow
            label="캐릭터 선제 발화 알림"
            subLabel="아침 인사 및 저녁 안부 선제 메시지를 받습니다 (Spring Batch / FCM 연동 예정)"
            hasSwitch
            switchValue={characterLeadEnabled}
            onSwitchChange={setCharacterLeadEnabled}
            borderBottom={false}
          />
        </SectionCard>

        <SectionCard title="이벤트 및 시간대">
          <SettingsRow
            label="야간 에티켓 시간 수신 제한"
            subLabel="22:00 ~ 08:00 사이에는 알림 소리를 끕니다"
            hasSwitch
            switchValue={nightRestriction}
            onSwitchChange={setNightRestriction}
          />
          <SettingsRow
            label="이벤트 및 마케팅 알림"
            subLabel="피치걸스 앨범 발매 및 팬미팅 소식을 받습니다"
            hasSwitch
            switchValue={marketingEnabled}
            onSwitchChange={setMarketingEnabled}
            borderBottom={false}
          />
        </SectionCard>

        <View style={styles.noticeBox}>
          <Text style={styles.noticeTitle}> OS 알림 권한 안내</Text>
          <Text style={styles.noticeText}>
            위 토글은 피치톡 앱 내의 [알림 수신 선호도] 설정입니다. 실제 시스템 푸시를 수신하려면 휴대폰 OS 설정에서 피치톡 알림 권한이 허용되어 있어야 합니다. (FCM 백엔드 푸시는 실제 배포 빌드 시 활성화됩니다)
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  noticeBox: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: 14,
    padding: spacing.md,
  },
  noticeTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  noticeText: {
    fontSize: fontSize.caption,
    color: colors.textSecondary,
    lineHeight: 17,
  },
});

export default NotificationSettingsScreen;
