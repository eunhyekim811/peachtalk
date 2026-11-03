import { Platform } from 'react-native';

function utf8Base64(value: string) {
  const bytes = encodeURIComponent(value).replace(/%([\dA-F]{2})/g, (_match, hex: string) => String.fromCharCode(parseInt(hex, 16)));
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes.charCodeAt(i), b = bytes.charCodeAt(i + 1), c = bytes.charCodeAt(i + 2);
    result += alphabet[a >> 2] + alphabet[((a & 3) << 4) | (Number.isNaN(b) ? 0 : b >> 4)]
      + (Number.isNaN(b) ? '=' : alphabet[((b & 15) << 2) | (Number.isNaN(c) ? 0 : c >> 6)])
      + (Number.isNaN(c) ? '=' : alphabet[c & 63]);
  }
  return result;
}

// Spring @RequestPart의 JSON 파트에는 application/json Content-Type이 필요하다.
export async function multipartRequest(request: unknown, images: { profileImage?: string; backgroundImage?: string } = {}) {
  const form = new FormData();
  if (Platform.OS === 'web') {
    form.append('request', new Blob([JSON.stringify(request)], { type: 'application/json' }), 'request.json');
  } else {
    // Android/iOS의 data URI 본문 지원을 사용해 비밀번호가 든 JSON을 디스크에 쓰지 않는다.
    form.append('request', { uri: 'data:application/json;base64,' + utf8Base64(JSON.stringify(request)),
      name: 'request.json', type: 'application/json' } as unknown as Blob);
  }
  for (const [name, uri] of Object.entries(images)) {
    if (!uri) continue;
    const png = /\.png(?:\?|$)/i.test(uri);
    if (Platform.OS === 'web') {
      const response = await fetch(uri);
      if (!response.ok) throw new Error('사진 파일을 읽지 못했습니다.');
      form.append(name, await response.blob(), `${name}.${png ? 'png' : 'jpg'}`);
    } else {
      form.append(name, { uri, name: `${name}.${png ? 'png' : 'jpg'}`, type: png ? 'image/png' : 'image/jpeg' } as unknown as Blob);
    }
  }
  return form;
}
