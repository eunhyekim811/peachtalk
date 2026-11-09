// 팬채팅 알림 두 개는 서버 설정에 연결했다 (S15P31C109-280, GET·PATCH /members/me/notification-settings).
// 이벤트 및 시간대 두 개는 이 페이지는 API 연결 필수 — 아직 backend API가 없어 기존 목업 동작을 유지한다.
import { Text } from '../../components/common/AppText';
import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { SettingsRow } from '../../components/common/SettingsRow';
import { SectionCard } from '../../components/common/SectionCard';
import { useNavigation } from '../../navigation/NavigationContext';
import { notificationSettingsService, type NotificationSettings } from '../../services/notificationSettingsService';

export const NotificationSettingsScreen: React.FC = () => {
  const navigation = useNavigation();

  // 서버 값을 받기 전(null)과 저장 중에는 토글을 잠근다. 연달아 누른 요청의 응답이 뒤섞이지 않게 하기 위해서다
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [marketingEnabled, setMarketingEnabled] = useState(false);
  const [nightRestriction, setNightRestriction] = useState(true);

  useEffect(() => {
    let active = true;
    notificationSettingsService.getSettings()
      .then((loaded) => { if (active) setSettings(loaded); })
      .catch((failure) => {
        if (active) setSettingsError(failure instanceof Error ? failure.message : '알림 설정을 불러오지 못했어요.');
      });
    return () => { active = false; };
  }, []);

  // 누르면 바로 바뀐 것처럼 보이고, 저장에 실패하면 원래 값으로 되돌린다
  const changeSetting = async (patch: Partial<NotificationSettings>) => {
    if (!settings || saving) return;
    const previous = settings;
    setSettings({ ...settings, ...patch });
    setSaving(true);
    setSettingsError(null);
    try {
      setSettings(await notificationSettingsService.updateSettings(patch));
    } catch (failure) {
      setSettings(previous);
      setSettingsError(failure instanceof Error ? failure.message : '알림 설정을 저장하지 못했어요.');
    } finally {
      setSaving(false);
    }
  };
  const settingsLocked = !settings || saving;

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
            switchValue={settings?.pushEnabled ?? false}
            onSwitchChange={(value) => { void changeSetting({ pushEnabled: value }); }}
            disabled={settingsLocked}
          />
          <SettingsRow
            label="캐릭터 선제 발화 알림"
            subLabel="한동안 대화가 없으면 캐릭터가 먼저 말을 걸어요"
            hasSwitch
            switchValue={settings?.proactiveEnabled ?? false}
            onSwitchChange={(value) => { void changeSetting({ proactiveEnabled: value }); }}
            disabled={settingsLocked}
            borderBottom={false}
          />
        </SectionCard>
        {settingsError && <Text style={styles.errorText} accessibilityRole="alert">{settingsError}</Text>}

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
            위 토글은 피치톡 앱 내의 [알림 수신 선호도] 설정입니다. 실제 시스템 푸시를 수신하려면 휴대폰 OS 설정에서 피치톡 알림 권한이 허용되어 있어야 합니다.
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
  errorText: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.error,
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
