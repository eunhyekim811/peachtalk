const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

function renderProfile(character, width = 390) {
  const calls = [];
  const React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
  const native = {
    Image: 'Image', ScrollView: 'ScrollView', TouchableOpacity: 'Button', View: 'View',
    StyleSheet: { create: styles => styles, absoluteFill: {} }, useWindowDimensions: () => ({ width }),
  };
  const source = fs.readFileSync(path.join(__dirname, '../src/screens/characters/CharacterProfileScreen.tsx'), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true,
  } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (name === 'react') return React;
    if (name === 'react-native') return native;
    if (name.endsWith('/AppContext')) return { useApp: () => ({ characters: [character] }) };
    if (name.endsWith('/NavigationContext')) return {
      useRoute: () => ({ params: { characterId: character.id } }),
      useNavigation: () => ({ navigate: (...args) => calls.push(args), goBack: () => calls.push(['back']) }),
    };
    if (name.endsWith('/colors')) return { colors: { white: '#FFFFFF' } };
    if (name.endsWith('/AppText')) return { Text: 'Text' };
    if (name.endsWith('/Icon')) return { Icon: 'Icon' };
    if (name.endsWith('/CharacterImage')) return { CharacterImage: 'CharacterImage' };
    throw new Error(name);
  }, module, module.exports);
  const tree = module.exports.CharacterProfileScreen();
  function find(node, predicate) {
    if (!node || typeof node !== 'object') return undefined;
    return predicate(node) ? node : node.children?.flat(Infinity).map(child => find(child, predicate)).find(Boolean);
  }
  return { tree, calls, find: predicate => find(tree, predicate) };
}

test('the central profile photo opens the introduction and the description appears below the name', () => {
  const character = { id: '42', code: 'komi', name: '코미', englishName: 'KOMI', shortBio: '오늘도 반가워!',
    role: '보컬', themeColor: '#F6C6D9', channelPreviewText: '소개 보러 와요!',
    profileImageUrl: 'https://images.example.test/komi.png' };
  const screen = renderProfile(character);
  assert.equal(screen.tree.children[0].children[0].props.character.profileImageUrl, character.profileImageUrl);
  assert.equal(screen.tree.children[0].children[0].props.fallbackSource, undefined);
  assert.equal(screen.find(node => node.props.accessibilityLabel === '코미 프로필 사진').props.fallbackSource, undefined);
  const photoButton = screen.find(node => node.props.accessibilityLabel === '코미 소개 보기');
  assert.equal(photoButton.type, 'Button');
  assert.equal(photoButton.children[0].props.accessibilityLabel, '코미 프로필 사진');
  assert.equal(screen.find(node => node.props.accessibilityLabel === '코미 미니 캐릭터'), undefined);
  assert.equal(screen.find(node => node.children?.includes(character.englishName)), undefined);
  assert.equal(screen.find(node => node.children?.includes(character.channelPreviewText)), undefined);
  const textGroup = screen.find(node => node.type === 'View' && node.children?.[0]?.children?.[0] === character.name);
  assert.equal(textGroup.children[1].children[0], character.shortBio);
  assert.equal(textGroup.children[1].props.style.textAlign, 'center');
  assert.ok(textGroup.children[1].props.style.fontSize < textGroup.children[0].props.style.fontSize);
  photoButton.props.onPress();
  screen.find(node => node.props.accessibilityLabel === '코미 프로필에서 피치걸스 공식 채널 바로가기').props.onPress();
  screen.find(node => node.props.accessibilityLabel === '코미와 1:1 대화하기').props.onPress();
  screen.find(node => node.props.accessibilityLabel === '캐릭터 목록으로 돌아가기').props.onPress();
  assert.deepEqual(screen.calls, [
    ['CharacterChannel', { characterId: '42' }],
    ['MainTabs', { screen: 'CharactersTab', params: { screen: 'PeachGirls', initial: false } }, { pop: true }],
    ['ChatRoom', { characterId: '42' }], ['back'],
  ]);
  assert.equal(screen.tree.children.at(-1).type, 'View');
  assert.equal(screen.tree.children.at(-1).children.filter(node => node.type === 'Button').length, 2);
});

test('profile supports external characters, server photo URLs and responsive circular portraits', () => {
  for (const width of [320, 390, 844]) {
    const character = { id: '99', code: 'external', name: '새 캐릭터', englishName: 'NEW', shortBio: '새로운 소개',
      themeColor: '#ABCDEF', profileImageUrl: 'https://example-bucket.s3.ap-northeast-2.amazonaws.com/profile.png?X-Amz-Signature=test-signature' };
    const screen = renderProfile(character, width);
    const background = screen.tree.children[0];
    assert.equal(background.props.pointerEvents, 'none');
    assert.equal(background.props.importantForAccessibility, 'no-hide-descendants');
    assert.equal(background.children[0].type, 'CharacterImage');
    assert.equal(background.children[0].props.character, character);
    assert.equal(background.children[0].props.resizeMode, 'cover');
    const portrait = screen.find(node => node.props.accessibilityLabel === '새 캐릭터 프로필 사진');
    assert.equal(portrait.props.character.profileImageUrl, character.profileImageUrl);
    assert.equal(portrait.props.fallbackSource, undefined);
    const size = Object.assign({}, ...portrait.props.style);
    assert.equal(size.width, size.height);
    assert.equal(size.borderRadius, size.width / 2);
    assert.ok(size.width >= 112 && size.width <= 160);
    assert.ok(screen.find(node => node.children?.includes(character.shortBio)));
  }
});
