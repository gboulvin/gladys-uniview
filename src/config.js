// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest. This module only provides defaults and
// normalizes the received object, so the rest of the code never meets
// `undefined` or a number typed as a string.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  host: '',
  port: 80,
  use_https: false,
  username: 'admin',
  password: '',
  channels: 1,
};

const toInt = (value, fallback, min, max) => {
  const number = Math.trunc(Number(value ?? fallback));
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, number));
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    host: String(raw.host ?? DEFAULT_CONFIG.host)
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, ''),
    port: toInt(raw.port, DEFAULT_CONFIG.port, 1, 65535),
    // A form can send "false" as a string: only an explicit true counts.
    use_https: raw.use_https === true || raw.use_https === 'true',
    username: String(raw.username ?? DEFAULT_CONFIG.username),
    password: String(raw.password ?? DEFAULT_CONFIG.password),
    channels: toInt(raw.channels, DEFAULT_CONFIG.channels, 1, 64),
  };
}

/** True when the config holds what is needed to reach the device. */
export function isConfigured(config) {
  return config.host !== '' && config.password !== '';
}
