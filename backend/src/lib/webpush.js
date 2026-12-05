/**
 * Web Push sem dependência: criptografia aes128gcm (RFC 8291 / RFC 8188) + VAPID (RFC 8292)
 * só com o `crypto` do Node. Funciona com Chrome/Android (FCM), Firefox (Mozilla) e Safari/iPhone (Apple).
 */
const crypto = require('crypto');

const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s) => Buffer.from(String(s || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64');

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

/** Par de chaves VAPID novo (P-256), em base64url: público 65 bytes (não comprimido), privado 32 bytes. */
function gerarChavesVapid() {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  return { publicKey: b64u(ecdh.getPublicKey()), privateKey: b64u(ecdh.getPrivateKey()) };
}

/** Chave privada P-256 bruta (32 bytes) → KeyObject, usando JWK. */
function privateKeyObject(publicKeyB64u, privateKeyB64u) {
  const pub = fromB64u(publicKeyB64u);
  return crypto.createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', d: b64u(fromB64u(privateKeyB64u)), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
    format: 'jwk',
  });
}

/** Cabeçalho Authorization VAPID para o endpoint. */
function vapidAuthorization(endpoint, { publicKey, privateKey, subject }, nowSec = Math.floor(Date.now() / 1000)) {
  const aud = new URL(endpoint).origin;
  const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const payload = b64u(JSON.stringify({ aud, exp: nowSec + 12 * 3600, sub: subject || 'mailto:tocah@example.com' }));
  const data = `${header}.${payload}`;
  const sig = crypto.sign('sha256', Buffer.from(data), { key: privateKeyObject(publicKey, privateKey), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${data}.${b64u(sig)}, k=${publicKey}`;
}

/**
 * Criptografa o payload para a inscrição (keys.p256dh / keys.auth).
 * `teste` permite fixar a chave efêmera e o salt (vetor de teste da RFC 8291).
 */
function encrypt(payload, keys, teste = {}) {
  const uaPublic = fromB64u(keys.p256dh);
  const authSecret = fromB64u(keys.auth);
  const ecdh = crypto.createECDH('prime256v1');
  if (teste.asPrivate) ecdh.setPrivateKey(fromB64u(teste.asPrivate));
  else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const ecdhSecret = ecdh.computeSecret(uaPublic);
  const salt = teste.salt ? fromB64u(teste.salt) : crypto.randomBytes(16);

  const prkKey = hmac(authSecret, ecdhSecret);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = hmac(prkKey, Buffer.concat([keyInfo, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).subarray(0, 12);

  const plain = Buffer.concat([Buffer.from(typeof payload === 'string' ? payload : JSON.stringify(payload)), Buffer.from([2])]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);

  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  const header = Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic]);
  return { body: Buffer.concat([header, body]), debug: { cek, nonce, header, ecdhSecret, prkKey, ikm, prk } };
}

/**
 * Manda uma notificação. Retorna { ok, status, gone } — gone = inscrição não existe mais (apagar).
 * subscription: { endpoint, keys: { p256dh, auth } }
 */
async function sendNotification(subscription, payload, vapid, { ttl = 24 * 3600, urgency = 'normal', topic = '', fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  const { body } = encrypt(payload, subscription.keys);
  const headers = {
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(ttl),
    Urgency: urgency,
    Authorization: vapidAuthorization(subscription.endpoint, vapid),
  };
  if (topic) headers.Topic = String(topic).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(subscription.endpoint, { method: 'POST', headers, body, signal: controller?.signal });
    const status = res.status;
    return { ok: status >= 200 && status < 300, status, gone: status === 404 || status === 410 };
  } catch (error) {
    return { ok: false, status: 0, gone: false, error: error?.message || String(error) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

module.exports = { gerarChavesVapid, vapidAuthorization, encrypt, sendNotification, b64u, fromB64u };
