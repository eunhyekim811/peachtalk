import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useApp } from '../../state/AppContext';
import { DevScenarioType, chatService } from '../../services/chatService';
import { reportService } from '../../services/reportService';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { Icon } from '../common/Icon';
import { PrimaryButton } from '../common/PrimaryButton';

export const DevScenarioModal: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const { devScenario, setDevScenario, characters } = useApp();

  const scenarios: { key: DevScenarioType; title: string; desc: string }[] = [
    {
      key: 'NORMAL',
      title: '정상 응답 (기본)',
      desc: '메시지 전송 즉시 0.9초 후 자연스러운 Mock AI 답변 수신',
    },
    {
      key: 'DELAY',
      title: '응답 지연 (3초)',
      desc: '대화 전송 시 3초간 타이핑/로딩 상태 지속 후 수신',
    },
    {
      key: 'SEND_FAILURE',
      title: '전송 실패 및 재시도',
      desc: '네트워크 장애 시뮬레이션: 전송 실패 빨간색 표시 및 [재시도] 버튼 활성화',
    },
    {
      key: 'FILTER_WARNING',
      title: '가드레일 필터링 안내',
      desc: 'FastAPI 안전 가드레일에 의해 답변이 정제된 경고 메시지 반환',
    },
    {
      key: 'AUDIO_FAILURE',
      title: '음성 합성 실패',
      desc: 'TTS 오디오 생성 실패 상태 UI ([음성 준비 실패] 표시)',
    },
  ];

  const handleSelectScenario = (key: DevScenarioType) => {
    setDevScenario(key);
  };

  const handleToggleReportFailure = () => {
    reportService.forceFailure = !reportService.forceFailure;
    alert(`신고 접수 강제 실패 상태: ${reportService.forceFailure ? '켜짐' : '꺼짐'}`);
  };

  const handleResetAllChats = () => {
    characters.forEach((c) => chatService.resetChat(c.id));
    reportService.resetReports();
    alert('모든 캐릭터와의 대화 내역이 초기 Mock 상태로 복원되었습니다.');
  };

  return (
    <>
      {/* 화면 우측 상단 플로팅 DEV 버튼 */}
      <TouchableOpacity
        style={styles.floatingDevBtn}
        onPress={() => setVisible(true)}
        activeOpacity={0.8}
        accessibilityLabel="개발자 시나리오 패널 열기"
      >
        <Icon name="sliders" size={13} color="#FFFFFF" />
        <Text style={styles.devBtnText}>DEV</Text>
      </TouchableOpacity>

      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <View>
                <Text style={styles.title}>개발 테스트 시나리오 셀렉터</Text>
                <Text style={styles.subtitle}>
                  실제 서버/LLM 없이 다양한 예외 상황을 즉시 테스트합니다.
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setVisible(false)}
                style={styles.closeBtn}
              >
                <Icon name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
              <Text style={styles.sectionHeader}>대화 및 AI 응답 시나리오</Text>
              {scenarios.map((s) => {
                const isSelected = devScenario === s.key;
                return (
                  <TouchableOpacity
                    key={s.key}
                    style={[
                      styles.scenarioCard,
                      isSelected && styles.scenarioCardActive,
                    ]}
                    onPress={() => handleSelectScenario(s.key)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.scenarioTop}>
                      <Text
                        style={[
                          styles.scenarioTitle,
                          isSelected && styles.scenarioTitleActive,
                        ]}
                      >
                        {s.title}
                      </Text>
                      {isSelected && (
                        <View style={styles.activeTag}>
                          <Text style={styles.activeTagText}>선택됨</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.scenarioDesc}>{s.desc}</Text>
                  </TouchableOpacity>
                );
              })}

              <Text style={styles.sectionHeader}>기타 모듈 예외 테스트</Text>
              <View style={styles.extraRow}>
                <PrimaryButton
                  title="신고 접수 API 오류 강제 토글"
                  variant="secondary"
                  size="sm"
                  onPress={handleToggleReportFailure}
                  style={{ marginBottom: spacing.sm }}
                />
                <PrimaryButton
                  title="모든 캐릭터 대화 내역 초기화"
                  variant="outline"
                  size="sm"
                  onPress={handleResetAllChats}
                />
              </View>
            </ScrollView>

            <View style={styles.footer}>
              <PrimaryButton
                title="닫기"
                onPress={() => setVisible(false)}
                style={{ width: '100%' }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  floatingDevBtn: {
    position: 'absolute',
    bottom: 112,
    right: 12,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.charcoalCard,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 14,
    opacity: 0.85,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  devBtnText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    marginLeft: 3,
    letterSpacing: 0.5,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingBottom: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight,
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  body: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  sectionHeader: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
  },
  scenarioCard: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 12,
    padding: spacing.md,
    marginVertical: 4,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  scenarioCardActive: {
    borderColor: colors.peachPrimary,
    backgroundColor: colors.peachLight,
  },
  scenarioTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  scenarioTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  scenarioTitleActive: {
    color: colors.peachPrimary,
  },
  activeTag: {
    backgroundColor: colors.peachPrimary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activeTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  scenarioDesc: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  extraRow: {
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderLight,
  },
});

export default DevScenarioModal;
