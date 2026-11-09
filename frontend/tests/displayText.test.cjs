const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
function load(relative, imports = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', js)((id) => {
    assert.ok(Object.hasOwn(imports, id), id);
    return imports[id];
  }, module, module.exports);
  return module.exports;
}
const display = load('src/utils/displayText.ts');
test('display strips joined emoji, modifiers, flags, keycaps and decorative hearts', () => {
  assert.equal(display.withoutEmoji('안녕 👨‍👩‍👧‍👦 👍🏽 🇰🇷 1️⃣ ♡ 🎶!'), '안녕 !');
  assert.equal(display.withoutEmoji('테스트 🏃‍♀️💨 끝'), '테스트 끝');
  assert.equal(display.withoutEmoji('©️ ®️ ™️'), ' ');
});
test('ordinary text, numbers, copyright marks and line breaks survive', () => {
  const input = '1:1 대화 / 2026-10-27\n© PeachTalk ® ™ # *';
  assert.equal(display.withoutEmoji(input), input);
});
test('shared Text filters server strings and accessibility text without changing originals', () => {
  const React = require('react');
  const { Text } = load('src/components/common/AppText.tsx', {
    react: React, 'react-native': { Text: 'NativeText' }, '../../utils/displayText': display,
  });
  const original = '반가워요 🎵';
  const nested = React.createElement(Text, null, '다음 대사 💖');
  const tree = Text.render({ children: [original, 3, nested], accessibilityLabel: original, selectable: true }, null);
  assert.equal(tree.props.children[0], '반가워요 ');
  assert.equal(tree.props.children[1], 3);
  assert.equal(tree.props.children[2].type, Text);
  assert.equal(tree.props.accessibilityLabel, '반가워요 ');
  assert.equal(tree.props.selectable, true);
  assert.equal(original, '반가워요 🎵');
});

test('message Text preserves emoji sequences, whitespace and accessibility text', () => {
  const React = require('react');
  const { Text } = load('src/components/common/AppText.tsx', {
    react: React, 'react-native': { Text: 'NativeText' }, '../../utils/displayText': display,
  });
  const original = '안녕  👨‍👩‍👧‍👦 👍🏽 🇰🇷 1️⃣\n💖🎵';
  const tree = Text.render({ children: original, accessibilityLabel: original, preserveEmoji: true }, null);
  assert.equal(tree.props.children, original);
  assert.equal(tree.props.accessibilityLabel, original);
  assert.equal(Object.hasOwn(tree.props, 'preserveEmoji'), false);
});

test('user and AI message bubbles preserve content and avoid additional shrinking beside timestamps', () => {
  const React = require('react');
  const { createServices } = require('./helpers/loadServices.cjs');
  const services = createServices();
  let windowWidth = 390;
  const { Text } = load('src/components/common/AppText.tsx', {
    react: React, 'react-native': { Text: 'NativeText' }, '../../utils/displayText': display,
  });
  const { MessageBubble } = load('src/components/common/MessageBubble.tsx', {
    react: React,
    './AppText': { Text },
    'react-native': { View: 'View', TouchableOpacity: 'Button', StyleSheet: { create: styles => styles },
      useWindowDimensions: () => ({ width: windowWidth }) },
    '../../theme/colors': services.load('src/theme/colors.ts'),
    '../../theme/spacing': services.load('src/theme/spacing.ts'),
    '../../theme/typography': services.load('src/theme/typography.ts'),
    '../chat/ReplyPendingIndicator': { ReplyPendingIndicator: 'Pending' },
    './Avatar': { Avatar: 'Avatar' },
    './Icon': { Icon: 'Icon' },
  });
  function messageText(node) {
    if (!React.isValidElement(node)) return undefined;
    if (node.type === Text && node.props.preserveEmoji) return Text.render(node.props, null).props.children;
    return React.Children.toArray(node.props.children).map(messageText).find(value => value !== undefined);
  }
  function find(node, predicate) {
    if (!React.isValidElement(node)) return undefined;
    if (predicate(node)) return node;
    return React.Children.toArray(node.props.children).map(child => find(child, predicate)).find(Boolean);
  }
  for (const sender of ['user', 'ai']) {
    for (const text of ['불고기', '오늘은 불고기를 먹고 싶어', '😀💖👍🏽🇰🇷1️⃣👨‍👩‍👧‍👦', '반가워요  🎵\n오늘도 좋아요 💖']) {
      for (const width of [320, 390, 768]) {
        windowWidth = width;
        const tree = MessageBubble({
          character: { id: '1', name: '캐릭터' },
          message: { id: '1', sender, text, status: 'sent', voiceState: 'none', createdAt: '2026-11-06T00:00:00Z' },
        });
        assert.equal(messageText(tree), text);
        const content = find(tree, node => node.type === Text && node.props.preserveEmoji);
        assert.equal(content.props.textBreakStrategy, 'highQuality');
        assert.equal(content.props.lineBreakStrategyIOS, 'hangul-word');
        const bubble = find(tree, node => node.type === 'Button' && node.props.delayLongPress === 300);
        const bubbleStyle = Object.assign({}, ...bubble.props.style.filter(Boolean));
        assert.equal(bubbleStyle.flexShrink, 0);
        assert.ok(bubbleStyle.maxWidth <= width - 122);
      }
    }
  }
});
