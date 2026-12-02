import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CONNECTION_CHANGED_TRIGGER, SNAPSHOT_INTERVAL_MS } from '../src/site.js';
import { makeSite } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

test('discovery publishes the recorder and one camera per channel, accepted by Gladys', async () => {
  const { gladys, site } = makeSite({ channels: 3 });
  const devices = await site.buildDevices();
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 4);
  assert.match(devices[0].external_id, /SN123/);
  assert.equal(new Set(devices.map((d) => d.external_id)).size, 4, 'ids are unique');
});

test('every feature carries name, min, max, read_only and has_feedback', async () => {
  const { site } = makeSite({ channels: 2 });
  for (const device of await site.buildDevices()) {
    for (const f of device.features) {
      assert.equal(typeof f.name, 'string');
      assert.equal(typeof f.min, 'number');
      assert.equal(typeof f.max, 'number');
      assert.ok(f.min <= f.max);
      assert.equal(typeof f.read_only, 'boolean');
      assert.equal(typeof f.has_feedback, 'boolean');
    }
  }
});

test('external ids do not depend on the address or the device name', async () => {
  const a = await makeSite({ host: '10.0.0.2' }).site.buildDevices();
  const b = await makeSite({ host: '10.0.0.9' }).site.buildDevices();
  assert.deepEqual(
    a.map((d) => d.external_id),
    b.map((d) => d.external_id),
  );
});

test('discovery fails when the device is unreachable', async () => {
  const { site, client } = makeSite();
  client.state.down = true;
  await assert.rejects(site.buildDevices(), /timeout/);
});

test('poll publishes the online state and fires no event on the first read', async () => {
  const { gladys, site } = makeSite();
  const [recorder] = await site.buildDevices();
  await site.poll(recorder);
  assert.equal(gladys.fake.states.at(-1).state, 1);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('connection_changed fires once per transition, with declared keys only', async () => {
  const { gladys, site, client } = makeSite();
  const [recorder] = await site.buildDevices();
  await site.poll(recorder);
  client.state.down = true;
  await site.poll(recorder);
  await site.poll(recorder);
  assert.equal(gladys.fake.states.at(-1).state, 0);
  assert.equal(gladys.fake.sceneEvents.length, 1, 'one event for the drop, none for the repeat');
  client.state.down = false;
  await site.poll(recorder);
  assert.equal(gladys.fake.sceneEvents.length, 2);

  const trigger = manifest.scene_triggers.find((t) => t.key === CONNECTION_CHANGED_TRIGGER);
  const declared = [...trigger.fields, ...trigger.variables].map((f) => f.key);
  const [first, second] = gladys.fake.sceneEvents;
  assert.equal(first.key, CONNECTION_CHANGED_TRIGGER);
  assert.equal(first.data.status, 'offline');
  assert.equal(second.data.status, 'online');
  assert.equal(first.data.device, recorder.external_id);
  for (const key of Object.keys(first.data)) {
    assert.ok(declared.includes(key), `data.${key} is not declared`);
  }
});

test('poll ignores a camera device', async () => {
  const { gladys, site } = makeSite();
  const devices = await site.buildDevices();
  await site.poll(devices[1]);
  assert.equal(gladys.fake.states.length, 0);
});

test('getImage returns a fresh frame of the right channel, and refuses a stranger', async () => {
  const { site, client } = makeSite({ channels: 2 });
  const devices = await site.buildDevices();
  assert.match(await site.getImage(devices[2]), /^image\/jpg;base64,/);
  assert.deepEqual(client.state.snapshots, [2]);
  await assert.rejects(site.getImage({ external_id: 'other' }), /Unknown camera/);
});

test('the push loop publishes one snapshot per channel and stops on cleanup', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { gladys, site } = makeSite({ channels: 2 });
  await site.buildDevices();
  const stop = site.startPush();
  t.mock.timers.tick(SNAPSHOT_INTERVAL_MS);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(gladys.fake.cameraImages.length, 2);
  stop();
  t.mock.timers.tick(SNAPSHOT_INTERVAL_MS);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(gladys.fake.cameraImages.length, 2);
});

test('testConnection answers in four languages, success or failure', async () => {
  const { site, client } = makeSite();
  const ok = await site.testConnection();
  assert.match(ok.en, /Front door/);
  client.state.down = true;
  const ko = await site.testConnection();
  for (const lang of ['en', 'fr', 'de', 'es']) assert.match(ko[lang], /timeout/);
});
