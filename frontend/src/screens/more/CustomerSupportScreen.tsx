// 이 페이지는 API 연결 필수 — 현재 backend API가 없어 기존 목업 동작을 유지한다.
import { Text } from '../../components/common/AppText';
import { KeyboardScreen } from '../../components/common/KeyboardScreen';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { MOCK_FAQS, FaqItem } from '../../mocks/notices';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { useNavigation } from '../../navigation/NavigationContext';
import { Icon } from '../../components/common/Icon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { showNotice } from '../../state/noticeStore';

export const CustomerSupportScreen: React.FC = () => {
  const navigation = useNavigation();
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>('faq-1');
  const [inquiryText, setInquiryText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmitInquiry = () => {
    if (!inquiryText.trim()) {
      showNotice('문의 내용을 5자 이상 입력해주세요.');
      return;
    }
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setInquiryText('');
      showNotice('1:1 고객 문의가 접수되었습니다. 등록된 이메일로 24시간 내에 답변드립니다. (Mock 접수 완료)', { kind: 'success' });
    }, 600);
  };

  return (
    <KeyboardScreen style={styles.container}>
      <AppHeader
        title="피치톡 고객센터"
        onBack={() => navigation.goBack()}
        backgroundColor={colors.backgroundSecondary}
      />

      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* 자주 묻는 질문 (FAQ) */}
        <Text style={styles.sectionTitle}>자주 묻는 질문</Text>
        <View style={styles.faqCard}>
          {MOCK_FAQS.map((faq: FaqItem, idx) => {
            const isExpanded = expandedFaqId === faq.id;
            return (
              <View key={faq.id} style={[styles.faqItem, idx > 0 && styles.faqBorderTop]}>
                <TouchableOpacity
                  style={styles.faqHeader}
                  onPress={() => setExpandedFaqId(isExpanded ? null : faq.id)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.faqCategory}>[{faq.category}]</Text>
                  <Text style={styles.faqQuestion}>{faq.question}</Text>
                  <Icon
                    name={isExpanded ? 'close' : 'chevron-right'}
                    size={16}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
                {isExpanded && (
                  <View style={styles.faqAnswerBox}>
                    <Text style={styles.faqAnswerText}>{faq.answer}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* 1:1 문의하기 카드 */}
        <Text style={styles.sectionTitle}>1:1 문의 접수</Text>
        <View style={styles.inquiryCard}>
          <Text style={styles.inquiryDesc}>
            궁금한 점이나 오류 제보를 남겨주시면 개발팀과 운영팀이 신속히 확인하겠습니다.
          </Text>
          <TextInput
            style={styles.inquiryInput}
            placeholder="문의하실 내용을 상세히 적어주세요..."
            placeholderTextColor={colors.textMuted}
            value={inquiryText}
            onChangeText={setInquiryText}
            multiline
            maxLength={500}
          />
          <PrimaryButton
            title="문의 접수하기"
            onPress={handleSubmitInquiry}
            isLoading={isSubmitting}
            size="md"
            style={{ marginTop: spacing.md }}
          />
        </View>
      </ScrollView>
    </KeyboardScreen>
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
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  sectionTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
    textTransform: 'uppercase',
  },
  faqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  faqItem: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  faqBorderTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderLight,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  faqCategory: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.peachPrimary,
    marginRight: 6,
  },
  faqQuestion: {
    flex: 1,
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  faqAnswerBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.md,
    borderRadius: 10,
  },
  faqAnswerText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  inquiryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  inquiryDesc: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    lineHeight: 17,
  },
  inquiryInput: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 12,
    padding: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    minHeight: 90,
    textAlignVertical: 'top',
  },
});

export default CustomerSupportScreen;
