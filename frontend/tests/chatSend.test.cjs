const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
let slots = [], cursor = 0;
const React = {
  createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
  useState: (value) => { const i = cursor++; if (!(i in slots)) slots[i] = value;
    return [slots[i], (next) => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; },
  useRef: (value) => { const i = cursor++; return slots[i] ||= { current: value }; },
  useEffect: () => {},
};
function load(relative, imports, suffix = '') {
  const source = fs.readFileSync(path.join(__dirname, '..', relative), 'utf8') + suffix;
  const js = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true,
  }}).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', js)((name) => {
    if (name === 'react') return React;
    if (name in imports) return imports[name];
    if (name.includes('/theme/')) return { colors: {}, spacing: {}, fontSize: {}, fontWeight: {} };
    return new Proxy({}, { get: (_, key) => key });
  }, module, module.exports);
  return module.exports;
}
const native = { FlatList: 'FlatList', View: 'View', Text: 'Text', TextInput: 'TextInput', TouchableOpacity: 'Button',
  KeyboardAvoidingView: 'KeyboardAvoidingView', Platform: { OS: 'android' },
  StyleSheet: { create: x => x }, useWindowDimensions: () => ({ width: 400 }) };
const find = (tree, type) => {
  if (!tree || typeof tree !== 'object') return undefined;
  if (tree.type === type) return tree;
  return tree.children.flat(Infinity).map(x => find(x, type)).find(Boolean);
};
async function main() {
  const input = load('src/components/common/ChatInput.tsx', { 'react-native': native }).ChatInput;
  let accepted = 0, blocked = 0;
  const renderInput = props => { cursor = 0; return input(props); };
  const props = { onSend: () => { accepted++; return false; } };
  find(renderInput(props), 'TextInput').props.onChangeText('지워지면 안 되는 초안');
  find(renderInput(props), 'Button').props.onPress();
  assert.equal(find(renderInput(props), 'TextInput').props.value, '지워지면 안 되는 초안');
  const busy = { ...props, isLoading: true, onSendBlocked: () => blocked++ };
  find(renderInput(busy), 'Button').props.onPress();
  assert.equal(blocked, 1); assert.equal(accepted, 1);
  assert.equal(find(renderInput(busy), 'TextInput').props.editable, true);
  // 실제 화면 핸들러를 같은 렌더의 콜백으로 100번 호출: state 재렌더 전 경쟁을 재현한다.
  slots = []; cursor = 0;
  let resolveSend, calls = 0, failRefresh = true;
  const reply = { id: 'ai-1', characterId: 'komi', sender: 'ai', text: '안녕!', status: 'sent' };
  let refreshed = [reply];
  const sending = new Promise(resolve => { resolveSend = resolve; });
  const screen = load('src/screens/chat/ChatRoomScreen.tsx', {
    'react-native': native,
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 24, bottom: 16 }) },
    '../../state/AppContext': { useApp: () => ({ characters: [{ id: 'komi', name: '코미' }],
      user: { name: '신' }, chatRoomSettings: { komi: { roomName: '코미' } }, reopenChatRoom() {} }) },
    '../../navigation/NavigationContext': { useRoute: () => ({ params: { characterId: 'komi' } }), useNavigation: () => ({}) },
    '../../services/chatService': { chatService: { sendMessage: () => { calls++; return sending; }, getMessages: async () => { if (failRefresh) throw new Error('synthetic refresh failure'); return refreshed; } } },
  }, '\nexports.testContent = ChatRoomContent;').testContent;
  slots[2] = false;
  const renderScreen = () => { cursor = 0; return screen({}); };
  const send = find(renderScreen(), 'ChatInput').props.onSend;
  assert.equal(send('첫 메시지'), true);
  for (let i = 0; i < 100; i++) assert.equal(send('후속 메시지'), false);
  assert.equal(calls, 1);
  assert.equal(find(renderScreen(), 'SlideDownNotice').props.visible, true);
  resolveSend(reply); await new Promise(resolve => setImmediate(resolve));
  assert.equal(find(renderScreen(), 'ChatInput').props.isLoading, false);
  let tree = renderScreen();
  const shown = find(tree, 'FlatList').props.data;
  assert.equal(shown.find(message => message.sender === 'user').status, 'sent');
  assert.equal(shown.find(message => message.sender === 'ai').text, '안녕!');
  const refreshButton = find(tree, 'Button');
  assert.equal(refreshButton.props.accessibilityLabel, '다시 불러오기');
  assert.ok(JSON.stringify(tree).includes('최신 대화를 불러오지 못했어요.'));
  assert.ok(!JSON.stringify(tree).includes('메시지를 보내지 못했어요.'));
  refreshButton.props.onPress();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1); // 조회 재시도 실패여도 POST는 늘어나지 않는다.
  assert.equal(find(renderScreen(), 'FlatList').props.data.length, shown.length);
  failRefresh = false;
  refreshed = shown;
  find(renderScreen(), 'Button').props.onPress();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  assert.ok(!JSON.stringify(renderScreen()).includes('최신 대화를 불러오지 못했어요.'));

  assert.equal(find(renderScreen(), 'ChatInput').props.onSend('다음 정상 메시지'), true);
  assert.equal(calls, 2);
  console.log('Send UI checks passed: first-only concurrency, rejection draft, busy notice, unlock. Hook harness; no device rendering.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
