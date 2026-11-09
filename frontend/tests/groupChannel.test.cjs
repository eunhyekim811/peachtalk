const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

function groupChannel() {
  const slots = [];
  let index = 0;
  const navigation = [], links = [];
  const keyboard = { dismissed: 0, dismiss() { this.dismissed++; } };
  const user = { name: '테스트 사용자', avatarImageUri: 'https://example.test/user.png' };
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState(initial) {
      const position = index++;
      if (!(position in slots)) slots[position] = initial;
      return [slots[position], value => { slots[position] = typeof value === 'function' ? value(slots[position]) : value; }];
    },
  };
  const native = {
    Image: 'Image', ImageBackground: 'Banner', ScrollView: 'ScrollView', TouchableOpacity: 'Button', View: 'View',
    TextInput: 'TextInput', Keyboard: keyboard,
    StyleSheet: { create: styles => styles, absoluteFill: {} },
    Linking: { openURL: async url => { links.push(url); } },
  };
  const source = fs.readFileSync(path.join(__dirname, '../src/screens/group/PeachGirlsScreen.tsx'), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true,
  } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (name === 'react') return React;
    if (name === 'react-native') return native;
    if (name === 'react-native-svg') return { __esModule: true, default: 'Svg', Circle: 'Circle', Path: 'Path', Rect: 'Rect' };
    if (name === 'lucide-react-native') return { Heart: 'Heart' };
    if (name === '@react-navigation/native') return { useNavigation: () => ({
      goBack: () => navigation.push(['back']), popTo: route => navigation.push([route]),
    }) };
    if (name.endsWith('/NavigationContext')) return { useNavigation: () => ({ navigate: (...args) => navigation.push(args) }) };
    if (name.endsWith('/AppContext')) return { useApp: () => ({ user, characters: [
      { id: '42', name: '코미', englishName: 'KOMI', themeColor: '#F6C6D9', profileImageUrl: 'https://example.test/komi.png' },
    ] }) };
    if (name.endsWith('/colors')) return { colors: { peachPrimary: '#F45B98', white: '#FFFFFF' } };
    if (name.endsWith('/noticeStore')) return { showNotice() {} };
    if (name.endsWith('peachtalk-welcome.png')) return 'welcome-photo';
    if (name.endsWith('peach-girls-logo.png')) return 'group-logo';
    if (name.endsWith('.png')) return 'group-banner';
    const component = name.split('/').pop();
    return { [component === 'AppText' ? 'Text' : component]: component };
  }, module, module.exports);
  const render = () => { index = 0; return module.exports.PeachGirlsScreen(); };
  function all(node) {
    if (!node || typeof node !== 'object') return [];
    return [node, ...node.children.flat(Infinity).flatMap(all)];
  }
  const find = predicate => all(render()).find(predicate);
  const tab = label => find(node => node.props.accessibilityRole === 'tab' && node.props.accessibilityLabel === label);
  return { render, find, findAll: predicate => all(render()).filter(predicate), tab, navigation, links, keyboard, user };
}

test('group banner is immediately followed by three horizontal tabs with artist selected initially', () => {
  const screen = groupChannel();
  const scroll = screen.find(node => node.type === 'ScrollView');
  assert.equal(scroll.children[0].type, 'Banner');
  const logo = scroll.children[0].children[1];
  assert.equal(logo.type, 'Image');
  assert.equal(logo.props.accessibilityLabel, '피치걸스 로고');
  assert.equal(logo.props.source, 'group-logo');
  assert.equal(logo.props.resizeMode, 'contain');
  const logoFile = fs.readFileSync(path.join(__dirname, '../assets/group/peach-girls-logo.png'));
  assert.equal(logoFile[25], 6, 'the wordmark PNG supports alpha transparency');
  assert.equal(logo.props.style.width, 132);
  assert.equal(logo.props.style.height, 100);
  assert.equal(screen.find(node => node.type === 'AppHeader').props.title, '피치걸스');
  const tabs = scroll.children[1];
  assert.equal(tabs.props.accessibilityRole, 'tablist');
  assert.equal(tabs.props.style.flexDirection, 'row');
  const track = tabs.children[0];
  assert.equal(track.type, 'ScrollView');
  assert.equal(track.props.horizontal, true);
  assert.equal(track.props.contentContainerStyle.flexDirection, 'row');
  assert.deepEqual(track.children.flat().map(node => node.props.accessibilityLabel), ['Artist', 'Video', 'Media']);
  assert.deepEqual(scroll.props.stickyHeaderIndices, [1]);
  assert.equal(screen.tab('Artist').props.accessibilityState.selected, true);
  screen.find(node => node.props.accessibilityLabel === '코미 프로필 보기').props.onPress();
  assert.deepEqual(screen.navigation, [['CharacterProfile', { characterId: '42' }]]);
});

test('tabs switch between artists, video and media while keeping links and comments functional', async () => {
  const screen = groupChannel();
  screen.tab('Video').props.onPress();
  assert.equal(screen.tab('Video').props.accessibilityState.selected, true);
  assert.equal(screen.tab('Artist').props.accessibilityState.selected, false);
  assert.equal(screen.find(node => node.props.accessibilityLabel === '코미 프로필 보기'), undefined);
  const videos = screen.findAll(node => node.props.accessibilityRole === 'link' && node.props.accessibilityLabel.endsWith('영상 보기'));
  assert.equal(videos.length, 11);
  assert.equal(new Set(videos.map(node => node.props.key)).size, 11);
  assert.equal(screen.find(node => node.children.includes('YouTube')), undefined);
  const thumbnail = screen.find(node => node.type === 'View' && node.children[0]?.type === 'Image');
  const youtubeBadge = thumbnail.children[1];
  assert.equal(youtubeBadge.children.length, 1);
  assert.equal(youtubeBadge.children[0].props.brand, 'YouTube');
  assert.equal(youtubeBadge.props.style.position, 'absolute');
  assert.equal(youtubeBadge.props.style.bottom, 8);
  assert.equal(youtubeBadge.props.style.right, 8);
  assert.equal(youtubeBadge.props.style.backgroundColor, undefined);
  assert.equal(youtubeBadge.props.pointerEvents, 'none');
  assert.equal(screen.find(node => node.children.includes('YouTube에서 영상 보기')), undefined);
  for (const video of videos) {
    const thumbnail = video.children[0].children[0];
    assert.equal(video.children[0].props.style.aspectRatio, 16 / 9);
    assert.equal(thumbnail.props.source.uri, `https://i.ytimg.com/vi/${video.props.key}/maxresdefault.jpg`);
    await video.props.onPress();
    assert.equal(screen.links.at(-1), `https://www.youtube.com/watch?v=${video.props.key}`);
  }
  assert.equal(screen.links[0], 'https://www.youtube.com/watch?v=szWLX0z7eDk');
  screen.tab('Media').props.onPress();
  assert.equal(screen.tab('Media').props.accessibilityState.selected, true);
  assert.equal(screen.find(node => node.children.includes('피치걸스 채널')), undefined);
  for (const label of ['YouTube 열기', 'Instagram 열기']) {
    const button = screen.find(node => node.props.accessibilityLabel === label);
    assert.equal(button.props.style.backgroundColor, '#FFFFFF');
    assert.equal(button.props.style.borderWidth, undefined);
    assert.equal(button.props.style.borderColor, undefined);
  }
  await screen.find(node => node.props.accessibilityLabel === 'YouTube 열기').props.onPress();
  assert.ok(screen.links.at(-1).startsWith('https://youtube.com/@peach_girls'));
  screen.find(node => node.props.accessibilityState?.expanded === false).props.onPress();
  assert.ok(screen.find(node => node.props.accessibilityState?.expanded === true));
  screen.tab('Artist').props.onPress();
  assert.ok(screen.find(node => node.props.accessibilityLabel === '코미 프로필 보기'));
});

test('welcome post shows official profile and photo, toggles a bookmark heart and accepts local comments', () => {
  const screen = groupChannel();
  screen.tab('Media').props.onPress();
  assert.ok(screen.find(node => node.children.includes('피치톡에 오신 걸 환영해요!')));
  assert.equal(screen.find(node => node.children.includes('목업 게시글 · 실제 채널과 연동 전')), undefined);
  assert.equal(screen.find(node => node.type === 'Avatar' && node.props.name === '피치걸스').props.imageSource, 'group-banner');
  const photo = screen.find(node => node.props.accessibilityLabel === '피치걸스 단체사진');
  assert.equal(photo.props.source, 'welcome-photo');
  assert.equal(photo.props.resizeMode, 'contain');
  assert.equal(photo.props.style.width, '100%');
  assert.equal(photo.props.style.height, '100%');
  const photoFrame = screen.find(node => node.type === 'View' && node.children.some(child => child?.props?.accessibilityLabel === '피치걸스 단체사진'));
  assert.equal(photoFrame.props.style.flexShrink, 0);
  const imageData = fs.readFileSync(path.join(__dirname, '../assets/group/peachtalk-welcome.png'));
  assert.equal(photoFrame.props.style.aspectRatio, imageData.readUInt32BE(16) / imageData.readUInt32BE(20));
  const button = label => screen.find(node => node.type === 'Button' && node.props.accessibilityLabel === label);
  assert.equal(button('좋아요'), undefined);
  assert.equal(button('싫어요'), undefined);
  assert.equal(button('찜하기').children.length, 1);
  assert.equal(button('찜하기').children[0].type, 'Heart');
  assert.equal(button('찜하기').props.accessibilityState.selected, false);
  assert.equal(button('찜하기').children[0].props.fill, 'none');
  button('찜하기').props.onPress();
  assert.equal(button('찜하기').props.accessibilityState.selected, true);
  assert.equal(button('찜하기').children[0].props.fill, '#F45B98');
  button('찜하기').props.onPress();
  assert.equal(button('찜하기').props.accessibilityState.selected, false);
  assert.equal(button('찜하기').children[0].props.fill, 'none');
  button('댓글').props.onPress();
  assert.equal(button('댓글').props.accessibilityState.expanded, true);
  assert.equal(button('댓글 등록').props.disabled, true);
  const input = () => screen.find(node => node.type === 'TextInput');
  input().props.onChangeText('   ');
  button('댓글 등록').props.onPress();
  assert.ok(screen.find(node => node.children[0] === '댓글 ' && node.children[1] === 0));
  input().props.onChangeText('  반가워요 💖  ');
  assert.equal(button('댓글 등록').props.disabled, false);
  button('댓글 등록').props.onPress();
  assert.ok(screen.find(node => node.children.includes('반가워요 💖') && node.props.preserveEmoji));
  assert.ok(screen.find(node => node.children.includes(screen.user.name)));
  assert.ok(screen.find(node => node.children[0] === '댓글 ' && node.children[1] === 1));
  assert.equal(input().props.value, '');
  assert.equal(screen.keyboard.dismissed, 1);
});
