const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const wp = require('../src/lib/webpush');

// Vetor de teste da RFC 8291 (seção 5 / apêndice A).
const V = {
  plaintext: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  ecdh: 'kyrL1jIIOHEzg3sM2ZWRHDRB62YACZhhSlknJ672kSs',
  prkKey: 'Snr3JMxaHVDXHWJn5wdC52WjpCtd2EIEGBykDcZW32k',
  ikm: 'S4lYMb_L0FxCeq0WhDx813KgSYqU26kOyzWUdsXYyrg',
  prk: '09_eUZGrsvxChDCGRCdkLiDXrReGOEVeSCdCcPBSJSc',
  cek: 'oIhVW04MRdy2XN9CiKLxTg',
  nonce: '4h_95klXJ5E_qnoN',
  header: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
};

/** Descriptografia do lado do celular (independente do encrypt) para conferir a ida e volta. */
function decryptAsUA(body, uaPrivate, uaPublic, auth) {
  const salt = body.subarray(0, 16);
  const idlen = body[20];
  const asPublic = body.subarray(21, 21 + idlen);
  const data = body.subarray(21 + idlen);
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(wp.fromB64u(uaPrivate));
  const secret = ecdh.computeSecret(asPublic);
  const H = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
  const ikm = H(H(wp.fromB64u(auth), secret), Buffer.concat([Buffer.from('WebPush: info\0'), wp.fromB64u(uaPublic), asPublic, Buffer.from([1])]));
  const prk = H(salt, ikm);
  const cek = H(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16);
  const nonce = H(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(data.subarray(data.length - 16));
  const out = Buffer.concat([d.update(data.subarray(0, data.length - 16)), d.final()]);
  assert.strictEqual(out[out.length - 1], 2, 'delimitador do último registro');
  return out.subarray(0, -1).toString();
}

test('RFC 8291: valores intermediários batem com o vetor de teste', () => {
  const { debug } = wp.encrypt(wp.fromB64u(V.plaintext).toString(), { p256dh: V.uaPublic, auth: V.auth }, { asPrivate: V.asPrivate, salt: V.salt });
  assert.strictEqual(wp.b64u(debug.ecdhSecret), V.ecdh);
  assert.strictEqual(wp.b64u(debug.prkKey), V.prkKey);
  assert.strictEqual(wp.b64u(debug.ikm), V.ikm);
  assert.strictEqual(wp.b64u(debug.prk), V.prk);
  assert.strictEqual(wp.b64u(debug.cek), V.cek);
  assert.strictEqual(wp.b64u(debug.nonce), V.nonce);
  assert.strictEqual(wp.b64u(debug.header), V.header);
});

test('ida e volta: o celular consegue abrir a notificação', () => {
  const ua = crypto.createECDH('prime256v1');
  ua.generateKeys();
  const auth = wp.b64u(crypto.randomBytes(16));
  const msg = { title: '🛒 Mercado · R$ 120,00', body: 'Sua parte R$ 24,00', url: '/financas' };
  const { body } = wp.encrypt(msg, { p256dh: wp.b64u(ua.getPublicKey()), auth });
  assert.deepStrictEqual(JSON.parse(decryptAsUA(body, wp.b64u(ua.getPrivateKey()), wp.b64u(ua.getPublicKey()), auth)), msg);
});

test('VAPID: JWT ES256 válido para o domínio do endpoint', () => {
  const keys = wp.gerarChavesVapid();
  const auth = wp.vapidAuthorization('https://fcm.googleapis.com/fcm/send/abc', { ...keys, subject: 'mailto:a@b.com' }, 1000);
  const m = auth.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);
  assert.ok(m, auth);
  assert.strictEqual(m[4], keys.publicKey);
  const payload = JSON.parse(wp.fromB64u(m[2]).toString());
  assert.strictEqual(payload.aud, 'https://fcm.googleapis.com');
  assert.strictEqual(payload.exp, 1000 + 12 * 3600);
  const pub = wp.fromB64u(keys.publicKey);
  const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: wp.b64u(pub.subarray(1, 33)), y: wp.b64u(pub.subarray(33)) }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(`${m[1]}.${m[2]}`), { key, dsaEncoding: 'ieee-p1363' }, wp.fromB64u(m[3])));
});

test('sendNotification: 410 marca a inscrição como apagada', async () => {
  const ua = crypto.createECDH('prime256v1');
  ua.generateKeys();
  const sub = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: wp.b64u(ua.getPublicKey()), auth: wp.b64u(crypto.randomBytes(16)) } };
  let seen = null;
  const r = await wp.sendNotification(sub, { title: 'oi' }, wp.gerarChavesVapid(), {
    fetchImpl: async (url, init) => {
      seen = init;
      return { status: 410 };
    },
  });
  assert.deepStrictEqual([r.ok, r.gone], [false, true]);
  assert.strictEqual(seen.headers['Content-Encoding'], 'aes128gcm');
  assert.match(seen.headers.Authorization, /^vapid t=/);
});

test('sendNotification tenta de novo quando a rede falha e reaproveita o token', async () => {
  const keys = wp.gerarChavesVapid();
  const ua = require('crypto').createECDH('prime256v1'); ua.generateKeys();
  const sub = { endpoint: 'https://web.push.apple.com/xyz', keys: { p256dh: wp.b64u(ua.getPublicKey()), auth: wp.b64u(require('crypto').randomBytes(16)) } };
  let n = 0; const auths = [];
  const fetchImpl = async (_u, o) => { n += 1; auths.push(o.headers.Authorization); if (n === 1) throw new Error('fetch failed'); return { status: 201, text: async () => '' }; };
  const r = await wp.sendNotification(sub, { title: 'x' }, { ...keys, subject: 'mailto:a@b.com' }, { fetchImpl });
  assert.equal(r.ok, true);
  assert.equal(n, 2);
  assert.equal(auths[0], auths[1]);
  let m = 0;
  const r2 = await wp.sendNotification(sub, { title: 'x' }, { ...keys, subject: 'mailto:a@b.com' }, { fetchImpl: async () => { m += 1; return { status: 400, text: async () => 'bad' }; } });
  assert.equal(r2.ok, false); assert.equal(m, 1); assert.equal(r2.error, 'bad');
});
