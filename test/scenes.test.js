import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { makeSite } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

test('take_snapshot pushes a fresh image and returns the declared outputs', async () => {
  const { gladys, site } = makeSite();
  const [, camera] = await site.buildDevices();
  const outputs = await SCENE_ACTIONS.take_snapshot(site, {
    fields: { device: camera.external_id },
  });
  assert.deepEqual(outputs, { taken: true });
  assert.equal(gladys.fake.cameraImages.length, 1);
  assert.equal(gladys.fake.cameraImages[0].device_external_id, camera.external_id);
  const declared = manifest.scene_actions[0].outputs.map((o) => o.key);
  for (const key of Object.keys(outputs)) assert.ok(declared.includes(key));
});

test('take_snapshot reports a non-camera device through its output', async () => {
  const { gladys, site } = makeSite();
  const [recorder] = await site.buildDevices();
  const outputs = await SCENE_ACTIONS.take_snapshot(site, {
    fields: { device: recorder.external_id },
  });
  assert.deepEqual(outputs, { taken: false });
  assert.equal(gladys.fake.cameraImages.length, 0);
});

test('take_snapshot fails when the camera is unreachable', async () => {
  const { site, client } = makeSite();
  const [, camera] = await site.buildDevices();
  client.state.down = true;
  await assert.rejects(
    SCENE_ACTIONS.take_snapshot(site, { fields: { device: camera.external_id } }),
    /timeout/,
  );
});
