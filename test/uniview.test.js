import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createClient, parseChallenge, digestAuthorization } from '../src/uniview.js';

const config = { host: 'cam', port: 80, use_https: false, username: 'admin', password: 'secret' };
const md5 = (s) => createHash('md5').update(s).digest('hex');
const CHALLENGE = 'Digest realm="uniview", nonce="abc123", qop="auth", opaque="op"';
const json = (data) => Buffer.from(JSON.stringify({ Response: { Data: data } }));

// A device that demands Digest authentication, then answers.
function fakeDevice(routes) {
  const calls = [];
  const request = async (opts) => {
    calls.push(opts);
    const auth = opts.headers.Authorization;
    if (!auth) {
      return { status: 401, headers: { 'www-authenticate': CHALLENGE }, body: Buffer.alloc(0) };
    }
    if (!auth.startsWith('Digest ') || !auth.includes('username="admin"')) {
      return { status: 401, headers: {}, body: Buffer.alloc(0) };
    }
    const body = routes[opts.path];
    return body
      ? { status: 200, headers: {}, body }
      : { status: 404, headers: {}, body: Buffer.alloc(0) };
  };
  return { request, calls };
}

test('parseChallenge reads quoted and bare parameters', () => {
  const { scheme, params } = parseChallenge('Digest realm="r", nonce="n", qop="auth", stale=false');
  assert.equal(scheme, 'digest');
  assert.deepEqual(params, { realm: 'r', nonce: 'n', qop: 'auth', stale: 'false' });
});

test('digestAuthorization computes the RFC 2617 response', () => {
  const header = digestAuthorization({
    params: { realm: 'r', nonce: 'n', qop: 'auth' },
    username: 'u',
    password: 'p',
    path: '/x',
    nc: 1,
    cnonce: 'c',
  });
  const expected = md5(`${md5('u:r:p')}:n:00000001:c:auth:${md5('GET:/x')}`);
  assert.ok(header.includes(`response="${expected}"`));
});

test('getDeviceInfo authenticates with Digest and parses the identity', async () => {
  const { request, calls } = fakeDevice({
    '/LAPI/V1.0/System/DeviceInfo': json({
      DeviceName: 'Door',
      DeviceModel: 'X1',
      SerialNumber: 'S9',
      FirmwareVersion: 'v2',
    }),
  });
  const info = await createClient(config, { request }).getDeviceInfo();
  assert.deepEqual(info, { name: 'Door', model: 'X1', serial: 'S9', firmware: 'v2' });
  assert.equal(calls.length, 2, 'one challenge, one authenticated request');
});

test('the challenge is reused by the next request', async () => {
  const { request, calls } = fakeDevice({
    '/LAPI/V1.0/System/DeviceInfo': json({ SerialNumber: 'S9' }),
  });
  const client = createClient(config, { request });
  await client.getDeviceInfo();
  await client.getDeviceInfo();
  assert.equal(calls.length, 3);
});

test('a refused password is reported without leaking it', async () => {
  const request = async () => ({
    status: 401,
    headers: { 'www-authenticate': CHALLENGE },
    body: Buffer.alloc(0),
  });
  await assert.rejects(createClient(config, { request }).getDeviceInfo(), (err) => {
    assert.match(err.message, /Authentication refused/);
    assert.ok(!err.message.includes('secret'));
    return true;
  });
});

test('getDeviceInfo refuses an answer without serial number', async () => {
  const { request } = fakeDevice({ '/LAPI/V1.0/System/DeviceInfo': json({ DeviceName: 'x' }) });
  await assert.rejects(createClient(config, { request }).getDeviceInfo(), /serial number/);
});

test('getSnapshot returns the SDK image string, and refuses non-JPEG or huge bodies', async () => {
  const path = '/LAPI/V1.0/Channels/2/Media/Video/Streams/0/Snapshot';
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  let { request } = fakeDevice({ [path]: jpeg });
  assert.equal(
    await createClient(config, { request }).getSnapshot(2),
    `image/jpg;base64,${jpeg.toString('base64')}`,
  );
  ({ request } = fakeDevice({ [path]: Buffer.from('<html>') }));
  await assert.rejects(createClient(config, { request }).getSnapshot(2), /not return a JPEG/);
  ({ request } = fakeDevice({ [path]: Buffer.concat([jpeg, Buffer.alloc(200 * 1024)]) }));
  await assert.rejects(createClient(config, { request }).getSnapshot(2), /too large/);
});
