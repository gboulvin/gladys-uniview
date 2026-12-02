import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, isConfigured } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig cleans the address and coerces form strings', () => {
  const config = normalizeConfig({
    host: ' https://192.168.1.64/ ',
    port: '8080',
    use_https: 'true',
    channels: '8',
  });
  assert.equal(config.host, '192.168.1.64');
  assert.equal(config.port, 8080);
  assert.equal(config.use_https, true);
  assert.equal(config.channels, 8);
});

test('normalizeConfig clamps out-of-range numbers and falls back on garbage', () => {
  assert.equal(normalizeConfig({ channels: 500 }).channels, 64);
  assert.equal(normalizeConfig({ channels: 0 }).channels, 1);
  assert.equal(normalizeConfig({ port: 'abc' }).port, DEFAULT_CONFIG.port);
});

test('use_https is only true for an explicit true', () => {
  assert.equal(normalizeConfig({ use_https: 'false' }).use_https, false);
  assert.equal(normalizeConfig({}).use_https, false);
});

test('isConfigured needs an address and a password', () => {
  assert.equal(isConfigured(normalizeConfig()), false);
  assert.equal(isConfigured(normalizeConfig({ host: '10.0.0.2' })), false);
  assert.equal(isConfigured(normalizeConfig({ host: '10.0.0.2', password: 'x' })), true);
});
