import { Text } from '../../components/common/AppText';
import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { CharacterImage } from '../../components/common/CharacterImage';
import { AppHeader } from '../../components/common/AppHeader';
import { Avatar } from '../../components/common/Avatar';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme/colors';
import type { CharacterId } from '../../types/character';
// API 연결 시 삭제 필요: 시작
import { characterImages } from '../../assets/characterImages';
// API 연결 시 삭제 필요: 끝

export const CharacterChannelScreen: React.FC = () => {
  const { characters } = useApp();
  const { width } = useWindowDimensions();
  const navigation = useNavigation();
  const route = useRoute<{ characterId: CharacterId }>();
  const character = characters.find((item) => item.id === route.params?.characterId) || characters[0];

  return (
    <View style={styles.container}>
      <AppHeader title={`${character.name} 채널`} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <CharacterImage character={character} style={[styles.cover, { height: width / 1.65 }]} accessibilityLabel={`${character.name} 채널 사진`} />
        <View style={styles.profileRow}>
          <Avatar
            size={70}
            // API 연결 시 복원: imageUrl={character.profileImageUrl}
            // API 연결 시 삭제 필요: 시작
            imageSource={characterImages[character.id]}
            // API 연결 시 삭제 필요: 끝
            textColor={character.themeColor}
            name={character.name}
          />
          <View style={styles.profileText}>
            <Text style={[styles.name, { color: character.themeColor }]}>{character.name}</Text>
            <Text style={styles.role}>{character.englishName}</Text>
          </View>
        </View>
        <Text style={styles.bio}>{character.bio}</Text>
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>공식 채널</Text>
          <Text style={styles.noticeText}>이곳에서 {character.name}의 새로운 소식을 만날 수 있습니다.</Text>
        </View>
        <TouchableOpacity
          style={styles.chatButton}
          onPress={() => navigation.navigate('ChatRoom', { characterId: character.id })}
          accessibilityRole="button"
          accessibilityLabel={`${character.name}와 1:1 대화하기`}
        >
          <Text style={styles.chatButtonText}>1:1 대화하기</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 32 },
  cover: { width: '100%', backgroundColor: colors.backgroundTertiary },
  profileRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20 },
  profileText: { marginLeft: 14, flex: 1 },
  name: { fontSize: 22, fontWeight: '700', color: colors.textPrimary },
  role: { marginTop: 6, fontSize: 14, color: colors.textSecondary },
  bio: { marginHorizontal: 20, marginTop: 22, fontSize: 15, lineHeight: 26, color: colors.textSecondary },
  notice: { marginHorizontal: 20, marginTop: 28, padding: 22, borderRadius: 20, backgroundColor: colors.backgroundSecondary },
  noticeTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  noticeText: { marginTop: 8, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  chatButton: { marginHorizontal: 20, marginTop: 20, minHeight: 58, paddingVertical: 14, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.peachPrimary },
  chatButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});

export default CharacterChannelScreen;
