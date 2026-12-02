// -----------------------------------------------------------------------------
// Scene actions. Declared in the manifest `scene_actions`, handled here by key.
//
// Scene TRIGGERS are the other direction: `connection_changed` is fired by the
// site when the device goes offline or comes back (see src/site.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Capture a fresh frame now and push it to the camera device, so the
  // dashboard (or a notification) shows it. Not a condition: the outcome is an
  // output, the scene author decides what to do with it.
  async take_snapshot(site, { fields }) {
    logger.info(`Scene action take_snapshot <- ${fields.device}`);
    const channel = await site.channelOf({ external_id: fields.device });
    if (channel === undefined) {
      return { taken: false };
    }
    await site.publishSnapshot(channel);
    return { taken: true };
  },
};
