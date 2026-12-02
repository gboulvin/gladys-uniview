import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import { createSite } from '../src/site.js';

export const IDENTITY = { name: 'Front door', model: 'IPC2122', serial: 'SN123', firmware: 'B1' };
export const JPEG = 'image/jpg;base64,/9j/4AAQ';

/** A fake Uniview client: no network. `state.down` makes it unreachable. */
export function fakeClient() {
  const state = { down: false, snapshots: [] };
  return {
    state,
    async getDeviceInfo() {
      if (state.down) throw new Error('timeout');
      return IDENTITY;
    },
    async getSnapshot(channel) {
      if (state.down) throw new Error('timeout');
      state.snapshots.push(channel);
      return JPEG;
    },
  };
}

export function makeSite(rawConfig = {}) {
  const gladys = createFakeGladys();
  const client = fakeClient();
  const config = normalizeConfig({ host: '10.0.0.2', password: 'x', ...rawConfig });
  return { gladys, client, config, site: createSite(gladys, config, client) };
}
