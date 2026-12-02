import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { UNIVIEW_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { makeSite } from './helpers.js';

const widget = WIDGETS[UNIVIEW_STATUS_WIDGET];

test('the content is rendered exactly as sent, online or offline', async () => {
  const { site, client } = makeSite({ channels: 4 });
  const online = await widget.get(site);
  assert.deepEqual(validateWidgetContent(online), []);
  const items = online.components.find((c) => c.type === 'status').items;
  assert.ok(items.some((i) => i.value === 'IPC2122'));
  assert.ok(items.some((i) => i.value === '4'));

  client.state.down = true;
  const offline = await widget.get(site);
  assert.deepEqual(validateWidgetContent(offline), []);
  assert.ok(offline.components[0].items.some((i) => i.color === 'danger'));
});

test('the refresh button publishes a snapshot per channel and answers a toast', async () => {
  const { gladys, site } = makeSite({ channels: 2 });
  await site.buildDevices();
  const button = (await widget.get(site)).components.find((c) => c.type === 'button');
  const message = await widget.action(site, {
    actionKey: button.action.key,
    params: button.action.params,
  });
  assert.equal(gladys.fake.cameraImages.length, 2);
  for (const lang of ['en', 'fr', 'de', 'es']) assert.ok(message[lang].length <= 200);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { site } = makeSite();
  await assert.rejects(widget.action(site, { actionKey: 'nope' }), /Unknown widget action/);
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
