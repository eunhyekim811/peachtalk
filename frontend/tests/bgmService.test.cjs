const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createServices, response } = require('./helpers/loadServices.cjs');

const character = { id: '42', name: '새 캐릭터', englishName: 'New', shortBio: '', bio: '', themeColor: '#123456', bgmAvailable: true };

test('BGM uses server character ID and fresh bearer token only on the configured API', async () => {
  const calls = [];
  const app = createServices((url, options) => {
    calls.push(url);
    if (url.endsWith('/auth/reissue')) return response({ accessToken: 'new-access', refreshToken: 'new-refresh' });
    if (options.headers.Authorization === 'Bearer test-access') return response({ code: 'ACCESS_TOKEN_EXPIRED' }, 401);
    return response(character);
  });
  const source = await app.load('src/services/bgmService.ts').getBgmSource('42');
  assert.deepEqual(source, { uri: 'https://api.example.test/api/characters/42/bgm', headers: { Authorization: 'Bearer new-access' } });
  assert.equal(calls.filter(url => url.endsWith('/characters/42')).length, 2);
});

test('unconfigured BGM has no bundled-character fallback', async () => {
  const app = createServices(() => response({ ...character, bgmAvailable: false }));
  await assert.rejects(app.load('src/services/bgmService.ts').getBgmSource('42'), error => error.code === 'NOT_FOUND');
});

test('leaving the room while metadata is loading prevents a playback source being returned', async () => {
  const controller = new AbortController();
  const app = createServices(() => { controller.abort(); return response(character); });
  await assert.rejects(app.load('src/services/bgmService.ts').getBgmSource('42', controller.signal), error => error.code === 'REQUEST_CANCELLED');
});

test('character code or arbitrary URL cannot become a playback request', async () => {
  const app = createServices();
  await assert.rejects(app.load('src/services/bgmService.ts').getBgmSource('https://outside.example/audio'), error => error.code === 'INVALID_RESPONSE');
});
