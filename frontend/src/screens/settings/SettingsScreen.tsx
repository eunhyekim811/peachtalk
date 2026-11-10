import { Text } from '../../components/common/AppText';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  Linking,
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { AppHeader } from '../../components/common/AppHeader';
import { SettingsRow } from '../../components/common/SettingsRow';
import { SectionCard } from '../../components/common/SectionCard';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { authService } from '../../services/authService';
import { REGISTRATION_TERMS } from '../../services/apiConfig';
import { showNotice } from '../../state/noticeStore';

export const SettingsScreen: React.FC = () => {
  const { logout } = useApp();
  const navigation = useNavigation();

  const [isLogoutDialogVisible, setIsLogoutDialogVisible] = useState(false);
  const [isDeleteAccountDialogVisible, setIsDeleteAccountDialogVisible] = useState(false);
  // 이 영역은 API 연결 필수 — 서버 알림 설정 API가 없어 기존 로컬 토글을 유지한다.
  const [notificationsPaused, setNotificationsPaused] = useState(false);
  const [withdrawPassword, setWithdrawPassword] = useState('');
  const [confirmPaid, setConfirmPaid] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');

  const handleLogout = async () => {
    setIsLogoutDialogVisible(false);
    try { await logout(); }
    catch { showNotice('기기에서 로그아웃했습니다. 서버 로그아웃 요청은 완료하지 못했습니다.', { kind: 'error' }); }
  };

  const handleDeleteAccount = async () => {
    if (withdrawing) return;
    if (!withdrawPassword) { setWithdrawError('현재 비밀번호를 입력해주세요.'); return; }
    setWithdrawing(true);
    setWithdrawError('');
    try {
      await authService.withdraw({ password: withdrawPassword, confirmActiveSubscription: confirmPaid });
      setWithdrawPassword('');
      setIsDeleteAccountDialogVisible(false);
    } catch (failure) {
      setWithdrawError(failure instanceof Error ? failure.message : '회원 탈퇴를 처리하지 못했습니다.');
    } finally { setWithdrawing(false); }
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="환경 설정"
        onBack={() => navigation.goBack()}
        backgroundColor={colors.backgroundSecondary}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <SectionCard title="기본정보" bordered={false}>
          <SettingsRow
            label="프로필 수정"
            borderBottom={false}
            onPress={() => navigation.navigate('ProfileEdit')}
          />
        </SectionCard>

        <SectionCard title="구독·결제" bordered={false}>
          <SettingsRow label="구독 관리" onPress={() => navigation.navigate('Subscription')} />
          <SettingsRow
            label="결제 내역"
            borderBottom={false}
            onPress={() => navigation.navigate('PaymentHistory')}
          />
        </SectionCard>

        <SectionCard title="알림" bordered={false}>
          <SettingsRow
            label="알림 일시정지 설정"
            hasSwitch
            switchValue={notificationsPaused}
            onSwitchChange={setNotificationsPaused}
          />
          <SettingsRow
            label="채팅 알림 설정"
            borderBottom={false}
            onPress={() => navigation.navigate('NotificationSettings')}
          />
        </SectionCard>

        <SectionCard title="기타" bordered={false}>
          <SettingsRow label="버전정보" valueText="1.0.0" showChevron={false} />
          <SettingsRow label="문의하기" onPress={() => navigation.navigate('CustomerSupport')} />
          <SettingsRow label="개인정보처리방침" onPress={() => {
            const url = REGISTRATION_TERMS.find((term) => term.termsType === 'PRIVACY_POLICY')?.url;
            if (url && /^https?:\/\//i.test(url)) void Linking.openURL(url).catch(() => showNotice('개인정보처리방침을 열지 못했습니다.', { kind: 'error' }));
            else showNotice('개인정보처리방침을 준비 중입니다.');
          }} />
          <SettingsRow
            label="로그아웃"
            isDestructive
            onPress={() => setIsLogoutDialogVisible(true)}
          />
          <SettingsRow
            label="회원 탈퇴"
            isDestructive
            borderBottom={false}
            onPress={() => setIsDeleteAccountDialogVisible(true)}
          />
        </SectionCard>

      </ScrollView>

      {/* 로그아웃 확인 다이얼로그 */}
      <ConfirmDialog
        visible={isLogoutDialogVisible}
        title="로그아웃"
        message="정말 피치톡에서 로그아웃하시겠습니까?"
        confirmText="로그아웃"
        isDestructive
        onConfirm={handleLogout}
        onCancel={() => setIsLogoutDialogVisible(false)}
      />

      {/* 회원 탈퇴 확인 다이얼로그 */}
      <ConfirmDialog
        visible={isDeleteAccountDialogVisible}
        title="회원 탈퇴"
        message="탈퇴하면 계정을 이용할 수 없습니다. 현재 비밀번호를 입력하고, 유료 구독 중이라면 탈퇴에 따른 이용 종료에 동의해주세요."
        confirmText="탈퇴하기"
        isDestructive
        onConfirm={handleDeleteAccount}
        isLoading={withdrawing}
        onCancel={() => { if (!withdrawing) { setIsDeleteAccountDialogVisible(false); setWithdrawPassword(''); setWithdrawError(''); } }}
      >
        <TextInput value={withdrawPassword} onChangeText={setWithdrawPassword} secureTextEntry placeholder="현재 비밀번호"
          accessibilityLabel="탈퇴 확인 비밀번호" style={{ width: '100%', padding: 12 }} />
        <SettingsRow label="유료 구독 중 탈퇴에 동의합니다" hasSwitch switchValue={confirmPaid} onSwitchChange={setConfirmPaid} />
        {!!withdrawError && <Text accessibilityRole="alert">{withdrawError}</Text>}
      </ConfirmDialog>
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
});

export default SettingsScreen;
