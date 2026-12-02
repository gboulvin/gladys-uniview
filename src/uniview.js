// -----------------------------------------------------------------------------
// Local client of a Uniview camera or NVR, over its LAPI HTTP interface.
//
// Everything stays on the home network: HTTP(S) requests to the device with
// HTTP Digest authentication (Basic when the device asks for it). The transport
// is injectable (`options.request`) so the tests never touch the network.
//
// The endpoints live in ENDPOINTS, in one place: firmware generations differ
// slightly, and this is the only spot to adjust.
// -----------------------------------------------------------------------------

import http from 'node:http';
import https from 'node:https';
import { createHash, randomBytes } from 'node:crypto';

export const ENDPOINTS = {
  deviceInfo: '/LAPI/V1.0/System/DeviceInfo',
  snapshot: (channel) => `/LAPI/V1.0/Channels/${channel}/Media/Video/Streams/0/Snapshot`,
};

const REQUEST_TIMEOUT_MS = 8000;
// Gladys refuses a camera image over 150 KB.
export const MAX_IMAGE_BYTES = 150 * 1024;

const md5 = (text) => createHash('md5').update(text).digest('hex');

/** Real transport: node:http(s). Self-signed certificates are common on cameras. */
export function nodeRequest({ https: useHttps, host, port, path, headers }) {
  return new Promise((resolve, reject) => {
    const lib = useHttps ? https : http;
    const req = lib.request(
      { host, port, path, method: 'GET', headers, rejectUnauthorized: false },
      (res) => {
        const chunks = [];
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          // A device answering with something huge is not a LAPI answer.
          if (size > 5 * 1024 * 1024) {
            req.destroy(new Error('Response too large'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () =>
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }),
        );
      },
    );
    req.setTimeout(REQUEST_TIMEOUT_MS, () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
    req.end();
  });
}

/** Parse `WWW-Authenticate: Digest realm="x", nonce="y", qop="auth"`. */
export function parseChallenge(header) {
  const scheme = /^\s*(\w+)/.exec(header ?? '')?.[1]?.toLowerCase();
  const params = {};
  for (const match of String(header ?? '').matchAll(/(\w+)=(?:"([^"]*)"|([^\s,]+))/g)) {
    params[match[1].toLowerCase()] = match[2] ?? match[3];
  }
  return { scheme, params };
}

/** Build the `Authorization` header answering a Digest challenge (RFC 2617). */
export function digestAuthorization({ params, username, password, path, nc, cnonce }) {
  const ha1 = md5(`${username}:${params.realm}:${password}`);
  const ha2 = md5(`GET:${path}`);
  const qop = params.qop ? params.qop.split(',')[0].trim() : undefined;
  const ncValue = String(nc).padStart(8, '0');
  const response = qop
    ? md5(`${ha1}:${params.nonce}:${ncValue}:${cnonce}:${qop}:${ha2}`)
    : md5(`${ha1}:${params.nonce}:${ha2}`);
  const parts = [
    `username="${username}"`,
    `realm="${params.realm}"`,
    `nonce="${params.nonce}"`,
    `uri="${path}"`,
    `response="${response}"`,
  ];
  if (qop) {
    parts.push(`qop=${qop}`, `nc=${ncValue}`, `cnonce="${cnonce}"`);
  }
  if (params.opaque) {
    parts.push(`opaque="${params.opaque}"`);
  }
  return `Digest ${parts.join(', ')}`;
}

/**
 * @param {{host:string, port:number, use_https:boolean, username:string, password:string}} config
 * @param {{request?: typeof nodeRequest}} [options]
 */
export function createClient(config, { request = nodeRequest } = {}) {
  let challenge;
  let nc = 0;

  function authorization(path) {
    if (!challenge) {
      return undefined;
    }
    if (challenge.scheme === 'basic') {
      return `Basic ${Buffer.from(`${config.username}:${config.password}`).toString('base64')}`;
    }
    nc += 1;
    return digestAuthorization({
      params: challenge.params,
      username: config.username,
      password: config.password,
      path,
      nc,
      cnonce: randomBytes(8).toString('hex'),
    });
  }

  async function send(path) {
    const headers = { Accept: '*/*' };
    const auth = authorization(path);
    if (auth) {
      headers.Authorization = auth;
    }
    return request({
      https: config.use_https,
      host: config.host,
      port: config.port,
      path,
      headers,
    });
  }

  /** GET with authentication: one retry on a 401 (new or expired nonce). */
  async function get(path) {
    let res = await send(path);
    if (res.status === 401) {
      challenge = parseChallenge(res.headers['www-authenticate']);
      nc = 0;
      res = await send(path);
    }
    if (res.status === 401) {
      throw new Error('Authentication refused: check the username and password');
    }
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Unexpected HTTP status ${res.status} for ${path}`);
    }
    return res.body;
  }

  return {
    /** Identity of the device: { name, model, serial, firmware }. */
    async getDeviceInfo() {
      const body = await get(ENDPOINTS.deviceInfo);
      let json;
      try {
        json = JSON.parse(body.toString('utf8'));
      } catch {
        throw new Error('The device answer is not a LAPI response');
      }
      const data = json?.Response?.Data ?? json?.Data ?? json;
      const serial = String(data.SerialNumber ?? data.DeviceSerialNumber ?? data.SN ?? '').trim();
      if (!serial) {
        throw new Error('The device did not report a serial number');
      }
      return {
        name: String(data.DeviceName ?? data.Name ?? 'Uniview'),
        model: String(data.DeviceModel ?? data.Model ?? data.DeviceType ?? ''),
        serial,
        firmware: String(data.FirmwareVersion ?? data.SoftwareVersion ?? ''),
      };
    },

    /** One JPEG frame of a channel, as the SDK image string. */
    async getSnapshot(channel) {
      const body = await get(ENDPOINTS.snapshot(channel));
      // JPEG magic number: refuse an error page served with a 200.
      if (body.length < 3 || body[0] !== 0xff || body[1] !== 0xd8) {
        throw new Error('The device did not return a JPEG image');
      }
      if (body.length > MAX_IMAGE_BYTES) {
        throw new Error(
          `Snapshot too large (${body.length} bytes): lower the stream resolution of the device`,
        );
      }
      return `image/jpg;base64,${body.toString('base64')}`;
    },
  };
}
