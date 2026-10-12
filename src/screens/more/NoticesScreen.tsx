import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { MOCK_NOTICES, NoticeItem } from '../../mocks/notices';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontSize, fontWeight } from '../../theme/typography';
import { AppHeader } from '../../components/common/AppHeader';
import { useNavigation } from '../../navigation/NavigationContext';

export const NoticesScreen: React.FC = () => {
  const navigation = useNavigation();

  return (
    <View style={styles.container}>
      <AppHeader
        title="공지사항"
        onBack={() => navigation.goBack()}
        backgroundColor={colors.backgroundSecondary}
      />

      <FlatList
        data={MOCK_NOTICES}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }: { item: NoticeItem }) => (
          <TouchableOpacity
            style={styles.noticeCard}
            onPress={() => alert(`[${item.title}]\n\n${item.content}`)}
            activeOpacity={0.7}
          >
            <View style={styles.noticeHeader}>
              {item.important && (
                <View style={styles.importantBadge}>
                  <Text style={styles.importantText}>중요</Text>
                </View>
              )}
              <Text style={styles.noticeDate}>{item.date}</Text>
            </View>
            <Text style={styles.noticeTitle}>{item.title}</Text>
            <Text style={styles.noticeSnippet} numberOfLines={2}>
              {item.content}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  listContent: {
    padding: spacing.lg,
  },
  noticeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  importantBadge: {
    backgroundColor: colors.peachPrimary,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    marginRight: 6,
  },
  importantText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  noticeDate: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
  },
  noticeTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  noticeSnippet: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});

export default NoticesScreen;
