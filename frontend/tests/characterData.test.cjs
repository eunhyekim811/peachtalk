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

test('remote portraits and user avatars show fallbacks on failure and recover when their source changes', () => {
  for (const [file, name] of [
    ['src/components/common/CharacterImage.tsx', 'CharacterImage'],
    ['src/components/common/Avatar.tsx', 'Avatar'],
  ]) {
    const { React, render } = hooks();
    const component = load(file, {
      react: React, 'react-native': native, '../../theme/colors': { colors }, './Icon': { Icon: 'Icon' },
      './AppText': { Text: native.Text },
      '../../assets/characterImages': { characterImages: { [character.id]: 101, 'replacement-id': 102 } },
    })[name];
    const props = (data) => name === 'CharacterImage' ? { character: data } : { name: data.name, imageUrl: data.profileImageUrl, textColor: data.themeColor };
    let tree = render(component, props(character));
    assert.equal(find(tree, 'Image').props.source.uri, character.profileImageUrl);
    find(tree, 'Image').props.onError();
    tree = render(component, props(character));
    assert.equal(find(tree, 'Image'), undefined);
    assert.equal(find(tree, 'Text').children[0], 'N');
    const changed = { ...character, id: 'replacement-id', profileImageUrl: 'https://images.example.test/replacement.png' };
    assert.equal(find(render(component, props(changed)), 'Image').props.source.uri, changed.profileImageUrl);
  }
});

test('Context creates settings for new IDs and ignores an older response after refresh', async () => {
  const { React, render } = hooks();
  const pending = [];
  const provider = load('src/state/AppContext.tsx', {
    react: React,
    '../services/authService': { authService: {} },
    '../services/characterService': { characterService: { getCharacters: () => new Promise((resolve) => pending.push(resolve)) } },
    '../services/profileService': { profileService: {} },
    '../types/user': { EMPTY_USER_PROFILE: {} },
    '../services/apiConfig': { API_CONFIG: {}, subscribeSession: () => () => {}, getSessionVersion: () => 0 },
    '../services/chatService': { chatService: {} },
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
  assert.equal(value().chatRoomSettings[character.id].roomName, `${character.name}와의 하루`);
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
