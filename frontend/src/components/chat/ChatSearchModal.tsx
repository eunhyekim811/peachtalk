import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ChatMessage } from '../../types/chat';
import { colors } from '../../theme/colors';
import { AppHeader } from '../common/AppHeader';
import { Icon } from '../common/Icon';

interface ChatSearchModalProps {
  visible: boolean;
  roomName: string;
  characterName: string;
  userName: string;
  messages: ChatMessage[];
  onSelect: (message: ChatMessage) => void;
  onClose: () => void;
}

const SearchPreview: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const normalizedText = text.normalize('NFC');
  const index = normalizedText.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  if (index < 0) return <Text style={styles.preview} numberOfLines={3}>{text}</Text>;
  const start = Math.max(0, index - 24);
  const end = Math.min(normalizedText.length, index + query.length + 64);
  return (
    <Text style={styles.preview} numberOfLines={3}>
      {start > 0 ? '…' : ''}{normalizedText.slice(start, index)}
      <Text style={styles.match}>{normalizedText.slice(index, index + query.length)}</Text>
      {normalizedText.slice(index + query.length, end)}{end < normalizedText.length ? '…' : ''}
    </Text>
  );
};

export const ChatSearchModal: React.FC<ChatSearchModalProps> = ({ visible, roomName, characterName, userName, messages, onSelect, onClose }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<TextInput>(null);
  const keyword = query.trim().normalize('NFC');
  const results = useMemo(() => keyword
    ? messages.filter((message) => message.text.normalize('NFC').toLocaleLowerCase().includes(keyword.toLocaleLowerCase())).reverse()
    : [], [messages, keyword]);

  if (!visible) return null;

  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={onClose} onShow={() => inputRef.current?.focus()}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <AppHeader title="대화 검색" subtitle={roomName} rightActions={[{ icon: 'close', onPress: onClose, accessibilityLabel: '대화 검색 닫기' }]} />
          <View style={styles.searchField}>
            <Icon name="search" size={20} color={colors.peachPrimary} />
            <TextInput
              ref={inputRef}
              style={styles.input}
              value={query}
              onChangeText={setQuery}
              placeholder="대화 내용을 검색하세요"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => Keyboard.dismiss()}
              maxLength={200}
              accessibilityLabel="대화 검색어 입력"
            />
            {query.length > 0 && (
              <TouchableOpacity style={styles.clearButton} onPress={() => { setQuery(''); inputRef.current?.focus(); }} accessibilityRole="button" accessibilityLabel="검색어 지우기">
                <Icon name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.resultCount} accessibilityLiveRegion="polite">{keyword ? `검색 결과 ${results.length}건` : '이 대화방에서 주고받은 메시지를 찾아보세요.'}</Text>
          <FlatList
            data={results}
            keyExtractor={(message) => message.id}
            style={styles.container}
            contentContainerStyle={styles.results}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.result}
                onPress={() => { Keyboard.dismiss(); onSelect(item); }}
                accessibilityRole="button"
                accessibilityLabel={`${item.sender === 'ai' ? characterName : userName}의 검색 결과: ${item.text}`}
                accessibilityHint="선택한 메시지가 있는 채팅 위치로 이동합니다"
                activeOpacity={0.7}
              >
                <View style={styles.meta}>
                  <Text style={styles.sender}>{item.sender === 'ai' ? characterName : userName}</Text>
                  <Text style={styles.time}>{new Date(item.createdAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</Text>
                </View>
                <SearchPreview text={item.text} query={keyword} />
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Icon name="search" size={34} color={colors.peachBorder} />
                <Text style={styles.emptyText}>{keyword ? '검색 결과가 없어요. 다른 단어로 검색해 보세요.' : '찾고 싶은 단어나 문장을 입력해 주세요.'}</Text>
              </View>
            }
          />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1 },
  searchField: { flexDirection: 'row', alignItems: 'center', gap: 10, margin: 16, paddingLeft: 14, paddingRight: 8, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.peachBorder, minHeight: 52 },
  input: { flex: 1, minWidth: 0, color: colors.textPrimary, fontSize: 15, paddingVertical: 14, outlineWidth: 0 },
  clearButton: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  resultCount: { color: colors.textSecondary, fontSize: 12, marginHorizontal: 20, marginBottom: 12 },
  results: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 24 },
  result: { paddingVertical: 18, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 },
  sender: { flex: 1, color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  time: { color: colors.textMuted, fontSize: 11 },
  preview: { color: colors.textSecondary, fontSize: 14, lineHeight: 22 },
  match: { color: colors.peachHover, backgroundColor: colors.peachLight, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 56, paddingHorizontal: 16, gap: 16 },
  emptyText: { color: colors.textSecondary, fontSize: 14, lineHeight: 22, textAlign: 'center' },
});
