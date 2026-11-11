const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const { createServices, response: httpResponse } = require('./helpers/loadServices.cjs');

function load(file, imports) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true,
  } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', js)((name) => {
    assert.ok(name in imports, `Unexpected import: ${name}`);
    return imports[name];
  }, module, module.exports);
  return module.exports;
}

const character = {
  id: 'external-ip-42', name: 'New character', englishName: 'NEW', role: '', shortBio: '', bio: '',
  themeColor: '#127ACD', profileImageUrl: 'https://images.example.test/new.png',
};
function service(fetch) {
  global.fetch = fetch;
  const harness = createServices((...args) => global.fetch(...args));
  harness.config.API_CONFIG.authToken = 'test-token';
  const api = harness.load('src/services/characterService.ts').characterService;
  return { api, config: harness.config.API_CONFIG };
}
const response = (data) => httpResponse(data);

test('server color and remote image survive without requiring an optional role field', async () => {
  const calls = [];
  const { api } = service(async (...args) => { calls.push(args); return response([{ ...character, outfits: { profile: 'old' } }]); });
  const [result] = await api.getCharacters();
  assert.equal(result.id, character.id);
  assert.equal(result.themeColor, character.themeColor);
  assert.equal(result.profileImageUrl, character.profileImageUrl);
  assert.equal(result.miniImageUrl, null);
  assert.equal(result.unreadCount, 0);
  assert.equal('outfits' in result, false);
  assert.equal(calls[0][0], 'https://api.example.test/api/characters');
  assert.equal(calls[0][1].headers.Authorization, 'Bearer test-token');
  assert.ok(calls[0][1].signal instanceof AbortSignal);
});

test('optional introduction supports external characters without requiring a known character ID', async () => {
  const introduction = {
    headline: 'A new introduction', tags: ['music'], quote: 'A short quote', description: 'A longer introduction',
    details: [{ label: 'Personality', value: 'Calm' }],
  };
  const { api } = service(async () => response([{ ...character, introduction }, { ...character, id: 'without-introduction' }]));
  const [withIntroduction, withoutIntroduction] = await api.getCharacters();
  assert.deepEqual(withIntroduction.introduction, introduction);
  assert.equal(withoutIntroduction.introduction, undefined);
});

test('malformed optional introduction data cannot break character rendering', async () => {
  const { api } = service(async () => response([{ ...character, introduction: {
    headline: 'A new introduction', tags: [null, '', 'music', 42], quote: {}, description: [],
    details: [null, {}, { label: 'Empty', value: '' }, { label: 42, value: 'Invalid' }, { label: 'Personality', value: 'Calm', internal: 'discard' }],
  } }]));
  const [result] = await api.getCharacters();
  assert.deepEqual(result.introduction, {
    headline: 'A new introduction', tags: ['music'], quote: undefined, description: undefined,
    details: [{ label: 'Personality', value: 'Calm' }],
  });
  for (const introduction of [null, false, 'invalid', [], { headline: ' ' }]) {
    global.fetch = async () => response([{ ...character, introduction }]);
    assert.equal((await api.getCharacters())[0].introduction, undefined);
  }
});

test('introduction sections preserve custom tabs and discard malformed or repeated sections', async () => {
  const section = { id: 'external-section', title: 'Custom tab', paragraphs: ['First paragraph'], facts: [{ label: 'Fact', value: 'Value' }] };
  const tagSection = { id: 'speech', title: 'Speech', paragraphs: [], facts: [], tags: ['Calm', 'Short sentences'] };
  const { api } = service(async () => response([{ ...character, introduction: {
    headline: 'Introduction', tags: [], details: [], sections: [
      null, {}, { id: '', title: 'Invalid' }, { id: 'empty', title: 'Empty', paragraphs: [null, ' '] },
      { ...section, paragraphs: [null, 'First paragraph', 42], facts: [null, {}, ...section.facts] },
      { ...section, title: 'Duplicate tab' },
      { ...tagSection, tags: [null, '', 'Calm', 42, 'Short sentences'] },
      { id: 'invalid-tags', title: 'Invalid', tags: [null, '', 42] },
    ],
  } }]));
  assert.deepEqual((await api.getCharacters())[0].introduction.sections, [section, tagSection]);
});

test('HTTP failure and malformed data reject instead of returning mock characters', async () => {
  const { api } = service(async () => httpResponse({ code: 'UPSTREAM_ERROR', message: 'Unavailable' }, 503));
  await assert.rejects(api.getCharacters(), (error) => error.status === 503 && error.code === 'UPSTREAM_ERROR');
  for (const data of [null, {}, [null], [{ ...character, themeColor: 'orange' }],
    [character, character]]) {
    global.fetch = async () => response(data);
    await assert.rejects(api.getCharacters());
  }
});

test('request timeout aborts the fetch', async () => {
  const { api, config } = service((_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  }));
  config.timeoutMs = 5;
  await assert.rejects(api.getCharacters(), (error) => error.code === 'REQUEST_TIMEOUT');
});

test('character detail uses its own endpoint', async () => {
  const urls = [];
  const { api } = service(async (url) => { urls.push(url); return response(character); });
  assert.equal((await api.getCharacterById(character.id)).id, character.id);
  assert.deepEqual(urls, ['https://api.example.test/api/characters/' + character.id]);
});

// Lightweight hook harness, matching the existing chatSend regression test.
function hooks() {
  let slots = [], cursor = 0;
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    createContext: () => ({ Provider: 'Provider' }),
    useState: (value) => {
      const i = cursor++;
      if (!(i in slots)) slots[i] = value;
      return [slots[i], (next) => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }];
    },
    useRef: (value) => { const i = cursor++; return slots[i] ||= { current: value }; },
    useEffect: () => {},
  };
  return { React, render: (component, props) => { cursor = 0; return component(props); } };
}
const native = { Image: 'Image', View: 'View', Text: 'Text', StyleSheet: { create: (s) => s, absoluteFill: {} } };
const colors = { backgroundTertiary: '#FFFFFF', textPrimary: '#111111' };
function find(tree, type) {
  if (!tree || typeof tree !== 'object') return undefined;
  if (tree.type === type) return tree;
  return tree.children.flat(Infinity).map((node) => find(node, type)).find(Boolean);
}

function findAll(tree, type) {
  if (!tree || typeof tree !== 'object') return [];
  return [...(tree.type === type ? [tree] : []), ...tree.children.flat(Infinity).flatMap(node => findAll(node, type))];
}

function chatListHarness(getChats) {
  const { React, render } = hooks();
  let focus;
  const listeners = new Set();
  const appState = {
    currentState: 'active',
    addEventListener(event, listener) {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
  };
  const screen = load('src/screens/chat/ChatListScreen.tsx', {
    react: { ...React, useCallback: callback => callback },
    'react-native': { ...native, ScrollView: 'ScrollView', RefreshControl: 'RefreshControl', AppState: appState },
    '@react-navigation/native': { useFocusEffect: callback => { focus = callback; } },
    '../../components/common/AppText': { Text: 'Text' },
    '../../state/AppContext': { useApp: () => ({
      characters: ['41', '42', '77', 'unopened'].map(id => ({ ...character, id })),
      chatRoomSettings: {}, hiddenChatIds: ['77'],
    }) },
    '../../navigation/NavigationContext': { useNavigation: () => ({}) },
    '../../services/chatService': { chatService: { getChats } },
    '../../components/common/AppHeader': { AppHeader: 'AppHeader' },
    '../../components/common/ChatListItem': { ChatListItem: 'ChatListItem' },
    '../../theme/colors': { colors }, '../../theme/spacing': { spacing: {} },
    '../../theme/typography': { fontSize: {}, fontWeight: {} },
  }).ChatListScreen;
  const tree = () => render(screen, {});
  tree();
  return { tree, enter: () => focus(), refresh: () => find(tree(), 'ScrollView').props.refreshControl.props.onRefresh(),
    changeAppState(state) {
      appState.currentState = state;
      for (const listener of listeners) listener(state);
    },
  };
}

test('chat list follows server room order on focus and refresh, excluding hidden and unopened rooms', async () => {
  let sessions = ['42', '77', 'unknown', '41'].map((characterId, index) => ({ characterId, unreadCount: index }));
  const h = chatListHarness(async () => sessions);
  const cleanup = h.enter();
  await new Promise(resolve => setImmediate(resolve));
  let tree = h.tree();
  assert.deepEqual(findAll(tree, 'ChatListItem').map(row => row.props.character.id), ['42', '41']);
  assert.equal(findAll(tree, 'ChatListItem')[1].props.unreadCount, 3);
  sessions = [...sessions].reverse();
  await find(tree, 'ScrollView').props.refreshControl.props.onRefresh();
  assert.deepEqual(findAll(h.tree(), 'ChatListItem').map(row => row.props.character.id), ['41', '42']);
  cleanup();
});

test('chat list polls delayed replies, avoids overlapping polls and pauses while inactive or unfocused', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const pending = [];
  const h = chatListHarness(() => new Promise(resolve => pending.push(resolve)));
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const cleanup = h.enter();
  t.after(cleanup);
  pending[0]([{ characterId: '42', unreadCount: 0 }]);
  await tick();
  t.mock.timers.tick(5000);
  assert.equal(pending.length, 2);
  t.mock.timers.tick(10000);
  assert.equal(pending.length, 2);
  pending[1]([{ characterId: '42', unreadCount: 1 }]);
  await tick();
  assert.equal(findAll(h.tree(), 'ChatListItem')[0].props.unreadCount, 1);
  h.changeAppState('background');
  t.mock.timers.tick(5000);
  assert.equal(pending.length, 2);
  h.changeAppState('active');
  assert.equal(pending.length, 3);
  pending[2]([{ characterId: '42', unreadCount: 2 }]);
  await tick();
  assert.equal(findAll(h.tree(), 'ChatListItem')[0].props.unreadCount, 2);
  cleanup();
  t.mock.timers.tick(5000);
  h.changeAppState('active');
  assert.equal(pending.length, 3);
});

test('chat list ignores older successes, errors and loading completions after newer requests or blur', async () => {
  const pending = [];
  const h = chatListHarness(() => new Promise((resolve, reject) => pending.push({ resolve, reject })));
  const rows = () => findAll(h.tree(), 'ChatListItem').map(row => row.props.character.id);
  const refreshing = () => find(h.tree(), 'ScrollView').props.refreshControl.props.refreshing;
  const hasError = () => findAll(h.tree(), 'Text').some(node => node.props.accessibilityRole === 'alert');
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const cleanup = h.enter(); // A: initial focus load
  const firstRefresh = h.refresh(); // B: newer refresh wins even if A finishes later
  pending[1].resolve([{ characterId: '42', unreadCount: 2 }]);
  await firstRefresh;
  pending[0].resolve([{ characterId: '41', unreadCount: 0 }]);
  await tick();
  assert.deepEqual(rows(), ['42']);
  assert.equal(refreshing(), false);

  const olderRefresh = h.refresh();
  const newerRefresh = h.refresh();
  pending[2].reject(new Error('stale error'));
  await olderRefresh;
  assert.equal(hasError(), false);
  assert.equal(refreshing(), true); // An older finally cannot stop the newer spinner.
  pending[3].resolve([{ characterId: '41', unreadCount: 1 }]);
  await newerRefresh;
  assert.deepEqual(rows(), ['41']);
  assert.equal(refreshing(), false);

  const olderSuccess = h.refresh();
  const newerFailure = h.refresh();
  pending[5].reject(new Error('latest error'));
  await newerFailure;
  assert.equal(hasError(), true);
  pending[4].resolve([{ characterId: '42', unreadCount: 0 }]);
  await olderSuccess;
  assert.deepEqual(rows(), ['41']);
  assert.equal(hasError(), true); // A stale success cannot clear the current error.

  const beforeBlur = h.refresh();
  cleanup();
  pending[6].resolve([{ characterId: '42', unreadCount: 0 }]);
  await beforeBlur;
  assert.deepEqual(rows(), ['41']);
  const leave = h.enter();
  assert.equal(refreshing(), false);
  pending[7].resolve([{ characterId: '42', unreadCount: 0 }]);
  await tick();
  assert.deepEqual(rows(), ['42']);
  assert.equal(hasError(), false);
  leave();
});

test('chat rows show unread counts with a plus prefix and hide the badge after reading', () => {
  const { React, render } = hooks();
  const { ChatListItem } = load('src/components/common/ChatListItem.tsx', {
    react: React, 'react-native': { ...native, TouchableOpacity: 'Button' }, './AppText': { Text: native.Text },
    './Avatar': { Avatar: 'Avatar' }, '../../theme/colors': { colors },
    '../../theme/spacing': { spacing: {} }, '../../theme/typography': { fontSize: {}, fontWeight: {} },
  });
  for (const unreadCount of [1, 2, 12, 123, 0, undefined]) {
    const tree = render(ChatListItem, { character, unreadCount, onPress() {}, onProfilePress() {} });
    const badges = findAll(tree, 'Text').flatMap(node => node.children)
      .filter(text => typeof text === 'string' && text.startsWith('+'));
    assert.deepEqual(badges, unreadCount > 0 ? [`+${unreadCount}`] : []);
    const openButton = findAll(tree, 'Button').find(node => node.props.accessibilityLabel.endsWith('대화방 열기'));
    assert.equal(openButton.props.accessibilityHint, unreadCount > 0 ? `안 읽은 메시지 ${unreadCount}개` : undefined);
  }
});

// useAuthImageSource 대역: 실제 훅처럼 같은 주소면 같은 객체를 돌려준다 (토큰 처리는 authImage.test.cjs에서 확인)
function authImageHook(headers) {
  const cache = new Map();
  const calls = [];
  const useAuthImageSource = (uri) => {
    calls.push(uri);
    if (!uri) return undefined;
    if (!cache.has(uri)) cache.set(uri, headers ? { uri, headers } : { uri });
    return cache.get(uri);
  };
  return { module: { useAuthImageSource }, calls };
}
// Avatar는 서버 주소 이미지를 expo-image로 그린다 (Expo Go Android의 RN Image는 headers를 싣지 않음)
const expoImage = { Image: 'RemoteImage' };

test('remote portraits and user avatars show fallbacks on failure and recover when their source changes', () => {
  for (const [file, name] of [
    ['src/components/common/CharacterImage.tsx', 'CharacterImage'],
    ['src/components/common/Avatar.tsx', 'Avatar'],
  ]) {
    const { React, render } = hooks();
    const component = load(file, {
      react: React, 'react-native': native, '../../theme/colors': { colors }, './Icon': { Icon: 'Icon' },
      './AppText': { Text: native.Text }, '../../state/useAuthImageSource': authImageHook().module,
      'expo-image': expoImage,
      '../../assets/characterImages': { characterImages: { [character.id]: 101, 'replacement-id': 102 } },
    })[name];
    const props = (data) => name === 'CharacterImage' ? { character: data } : { name: data.name, imageUrl: data.profileImageUrl, textColor: data.themeColor };
    const image = name === 'Avatar' ? 'RemoteImage' : 'Image';
    let tree = render(component, props(character));
    assert.equal(find(tree, image).props.source.uri, character.profileImageUrl);
    find(tree, image).props.onError();
    tree = render(component, props(character));
    assert.equal(find(tree, image), undefined);
    assert.equal(find(tree, 'Text').children[0], 'N');
    const changed = { ...character, id: 'replacement-id', profileImageUrl: 'https://images.example.test/replacement.png' };
    assert.equal(find(render(component, props(changed)), image).props.source.uri, changed.profileImageUrl);
  }
});

test('user avatars pass the authenticated image source through and keep local sources first', () => {
  const { React, render } = hooks();
  const hook = authImageHook({ Authorization: 'Bearer test-access' });
  const { Avatar } = load('src/components/common/Avatar.tsx', {
    react: React, 'react-native': native, '../../theme/colors': { colors }, './Icon': { Icon: 'Icon' },
    './AppText': { Text: native.Text }, '../../state/useAuthImageSource': hook.module, 'expo-image': expoImage,
  });
  const serverImage = 'https://api.example.test/api/images/members/17/profile-ab12cd34.png';
  // 서버 주소 이미지는 expo-image(RemoteImage)에 헤더째 넘기고, react-native Image는 쓰지 않는다
  const remote = render(Avatar, { name: '팬', imageUrl: serverImage });
  assert.deepEqual(find(remote, 'RemoteImage').props.source,
    { uri: serverImage, headers: { Authorization: 'Bearer test-access' } });
  assert.equal(find(remote, 'Image'), undefined);
  // 로컬 이미지(imageSource)가 있으면 서버 주소는 쓰지 않고 react-native Image로 그린다
  const local = render(Avatar, { name: '팬', imageUrl: serverImage, imageSource: 101 });
  assert.equal(find(local, 'Image').props.source, 101);
  assert.equal(find(local, 'RemoteImage'), undefined);
  assert.equal(hook.calls.at(-1), null);
  // 주소가 없으면 기본 아이콘
  const empty = render(Avatar, { name: '팬', imageUrl: null, isUserPlaceholder: true });
  assert.equal(find(empty, 'Image'), undefined);
  assert.equal(find(empty, 'RemoteImage'), undefined);
});

test('profile photos use the supplied local fallback when a server image is missing or fails', () => {
  const { React, render } = hooks();
  const { CharacterImage } = load('src/components/common/CharacterImage.tsx', {
    react: React, 'react-native': native, '../../theme/colors': { colors }, './AppText': { Text: native.Text },
  });
  const props = { character: { ...character, profileImageUrl: null }, fallbackSource: 101 };
  assert.equal(find(render(CharacterImage, props), 'Image').props.source, 101);
  props.character = character;
  let tree = render(CharacterImage, props);
  assert.deepEqual(find(tree, 'Image').props.source, { uri: character.profileImageUrl });
  find(tree, 'Image').props.onError();
  tree = render(CharacterImage, props);
  assert.equal(find(tree, 'Image').props.source, 101);
  find(tree, 'Image').props.onError();
  assert.equal(find(render(CharacterImage, props), 'Image'), undefined);
  assert.equal(find(render(CharacterImage, props), 'Text').children[0], 'N');
  props.fallbackSource = 102;
  assert.equal(find(render(CharacterImage, props), 'Image').props.source, 102);
  props.character = { ...character, profileImageUrl: 'https://images.example.test/replacement.png' };
  assert.deepEqual(find(render(CharacterImage, props), 'Image').props.source, { uri: props.character.profileImageUrl });
});

test('Context creates settings for new IDs and ignores an older response after refresh', async () => {
  const { React, render } = hooks();
  const pending = [];
  const provider = load('src/state/AppContext.tsx', {
    './useChatPreferences': { useChatPreferences: () => ({ preferences: { textSize: '보통', enterToSend: false }, ready: true, updatePreferences() {} }) },
    react: React,
    '../services/authService': { authService: {} },
    '../services/characterService': { characterService: { getCharacters: () => new Promise((resolve) => pending.push(resolve)) } },
    '../services/profileService': { profileService: {} },
    '../types/user': { EMPTY_USER_PROFILE: {} },
    '../services/apiConfig': { API_CONFIG: {}, subscribeSession: () => () => {}, getSessionVersion: () => 0 },
    '../services/chatService': { chatService: {} },
    '../services/pushService': { pushService: { register: async () => {}, unregister: async () => {} } },
    '@react-native-async-storage/async-storage': {}, 'expo-file-system': {}, '../theme/colors': { colors },
  }).AppProvider;
  const value = () => render(provider, {}).props.value;
  const first = value().refreshCharacters();
  const second = value().refreshCharacters();
  pending[1]([character]);
  await second;
  pending[0]([{ ...character, id: 'stale-id' }]);
  await first;
  assert.deepEqual(value().characters.map(({ id }) => id), [character.id]);
  assert.equal(value().chatRoomSettings[character.id].roomName, `${character.name}와의 대화방`);
  assert.equal(value().charactersLoading, false);
  assert.equal(value().charactersError, false);
});

test('numeric server IDs retain local introduction content through the character code', () => {
  const { React, render } = hooks();
  const lookedUp = [];
  const localIntro = { headline: '유지할 소개 제목', tags: [], details: [], sections: [
    { id: 'intro', title: '소개', paragraphs: ['기존 상세 소개 본문'], facts: [] },
  ] };
  const screen = load('src/screens/characters/CharacterChannelScreen.tsx', {
    react: React,
    'react-native': { ...native, Image: { resolveAssetSource: () => ({ width: 300, height: 400 }) },
      useWindowDimensions: () => ({ width: 400, fontScale: 1 }) },
    'lucide-react-native': { Megaphone: 'Megaphone' },
    'react-native-svg': { default: 'Svg', Defs: 'Defs', LinearGradient: 'LinearGradient', Rect: 'Rect', Stop: 'Stop' },
    '../../components/common/AppText': { Text: 'Text' },
    '../../components/common/CharacterImage': { CharacterImage: 'CharacterImage' },
    '../../components/common/Icon': { Icon: 'Icon' },
    '../../navigation/NavigationContext': { useNavigation: () => ({}), useRoute: () => ({ params: { characterId: '42' } }) },
    '../../state/AppContext': { useApp: () => ({ characters: [{ ...character, id: '42', code: 'external-code' }] }) },
    '../../theme/colors': { colors },
    '../../mocks/characterIntroductions': { MOCK_CHARACTER_INTRODUCTIONS: { 'external-code': localIntro } },
    '../../assets/characterGallery': { getCharacterGallery: code => { lookedUp.push(code); return []; } },
  }).CharacterChannelScreen;
  const tree = render(screen, {});
  assert.ok(JSON.stringify(tree).includes(localIntro.headline));
  assert.ok(JSON.stringify(tree).includes('기존 상세 소개 본문'));
  assert.deepEqual(lookedUp, ['external-code']);
});
