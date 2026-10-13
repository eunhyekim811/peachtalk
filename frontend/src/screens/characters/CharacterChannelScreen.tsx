import React from 'react';
import { ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { characterImages } from '../../assets/characterImages';
import { AppHeader } from '../../components/common/AppHeader';
import { Avatar } from '../../components/common/Avatar';
import { useNavigation, useRoute } from '../../navigation/NavigationContext';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme/colors';
import type { CharacterId } from '../../types/character';

export const CharacterChannelScreen: React.FC = () => {
  const { characters } = useApp();
  const navigation = useNavigation();
  const route = useRoute<{ characterId: CharacterId }>();
  const character = characters.find((item) => item.id === route.params?.characterId) || characters[0];
  const image = characterImages[character.id];

  return (
    <View style={styles.container}>
      <AppHeader title={`${character.name} 채널`} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <ImageBackground source={image} style={styles.cover} resizeMode="cover">
          <View style={styles.coverOverlay} />
        </ImageBackground>
        <View style={styles.profileRow}>
          <Avatar size={70} imageSource={image} name={character.name} />
          <View style={styles.profileText}>
            <Text style={styles.name}>{character.name}</Text>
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
  cover: { height: 210, justifyContent: 'flex-end' },
  coverOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 0, 0, 0.22)' },
  profileRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20 },
  profileText: { marginLeft: 14, flex: 1 },
  name: { fontSize: 22, fontWeight: '700', color: colors.textPrimary },
  role: { marginTop: 4, fontSize: 13, color: colors.textSecondary },
  bio: { marginHorizontal: 20, marginTop: 18, fontSize: 15, lineHeight: 23, color: colors.textSecondary },
  notice: { marginHorizontal: 20, marginTop: 28, padding: 20, borderRadius: 14, backgroundColor: colors.backgroundSecondary },
  noticeTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  noticeText: { marginTop: 8, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  chatButton: { marginHorizontal: 20, marginTop: 28, minHeight: 54, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FA4669' },
  chatButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});

export default CharacterChannelScreen;
