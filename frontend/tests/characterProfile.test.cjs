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
    if (name === 'react-native-svg') return { __esModule: true, default: 'Svg', Circle: 'Circle',
      Defs: 'Defs', LinearGradient: 'Gradient', Rect: 'Rect', Stop: 'Stop' };
    if (name.endsWith('/AppContext')) return { useApp: () => ({ characters: [character] }) };
    if (name.endsWith('/NavigationContext')) return {
      useRoute: () => ({ params: { characterId: character.id } }),
      useNavigation: () => ({ navigate: (...args) => calls.push(args), goBack: () => calls.push(['back']) }),
    };
    if (name.endsWith('/characterImages')) return { characterMiniImages: { komi: 123 }, characterProfileImageScales: {} };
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

test('profile keeps the mini character, introduction link and both existing actions', () => {
  const character = { id: '42', code: 'komi', name: '코미', englishName: 'KOMI', shortBio: '오늘도 반가워!',
    role: '보컬', themeColor: '#F6C6D9', channelPreviewText: '소개 보러 와요!' };
  const screen = renderProfile(character);
  assert.equal(screen.find(node => node.props.accessibilityLabel === '코미 미니 캐릭터').props.source, 123);
  assert.ok(screen.find(node => node.children?.includes(character.channelPreviewText)));
  screen.find(node => node.props.accessibilityHint === '코미의 소개 페이지로 이동합니다').props.onPress();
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

test('profile supports external characters, server mini URLs and responsive circular portraits', () => {
  for (const width of [320, 390, 844]) {
    const character = { id: '99', code: 'external', name: '새 캐릭터', englishName: 'NEW', shortBio: '새로운 소개',
      themeColor: '#ABCDEF', miniImageUrl: 'https://example.test/mini.png', profileImageUrl: 'https://example.test/profile.png' };
    const screen = renderProfile(character, width);
    assert.deepEqual(screen.find(node => node.props.accessibilityLabel === '새 캐릭터 미니 캐릭터').props.source,
      { uri: character.miniImageUrl });
    const portrait = screen.find(node => node.props.accessibilityLabel === '새 캐릭터 프로필 사진');
    const size = Object.assign({}, ...portrait.props.style);
    assert.equal(size.width, size.height);
    assert.equal(size.borderRadius, size.width / 2);
    assert.ok(size.width >= 112 && size.width <= 160);
    assert.ok(screen.find(node => node.children?.includes(character.shortBio)));
  }
});
