// -----------------------------------------------------------------------------
// A "site": one Uniview camera or NVR reached on the local network, seen as a
// connection status device (the recorder) plus one camera device per channel.
//
// External ids are built from the serial number the device reports, never from
// the IP address or a label: the user can change those, Gladys keys devices,
// their history, scenes and dashboards on the ids.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { createClient } from './uniview.js';

const logger = createLogger({ name: 'site' });

export const RECORDER_TYPE = 'recorder';
export const CAMERA_TYPE = 'camera';
export const FEATURE = { ONLINE: 'online', IMAGE: 'image' };

// Scene trigger key, as declared in the manifest `scene_triggers`.
export const CONNECTION_CHANGED_TRIGGER = 'connection_changed';
export const SCENE_TRIGGER_KEYS = [CONNECTION_CHANGED_TRIGGER];

// Snapshots pushed to Gladys: well under the 12 images/minute/device limit.
export const SNAPSHOT_INTERVAL_MS = 60_000;

export function createSite(gladys, config, client = createClient(config)) {
  let infoPromise;
  // Last known connection state, to fire the trigger on a CHANGE only.
  let wasOnline;

  // The identity is fetched once per site (a config change builds a new site).
  function info() {
    infoPromise ??= client.getDeviceInfo().catch((err) => {
      infoPromise = undefined;
      throw err;
    });
    return infoPromise;
  }

  const recorderIds = (serial) => gladys.externalIds(RECORDER_TYPE, serial);
  const cameraIds = (serial, channel) => gladys.externalIds(CAMERA_TYPE, `${serial}-${channel}`);

  /** Channel number of a camera device, or undefined when it is not one of ours. */
  async function channelOf(device) {
    const { serial } = await info();
    for (let channel = 1; channel <= config.channels; channel += 1) {
      if (cameraIds(serial, channel).device === device.external_id) {
        return channel;
      }
    }
    return undefined;
  }

  async function snapshot(channel) {
    return client.getSnapshot(channel);
  }

  async function publishSnapshot(channel) {
    const { serial } = await info();
    await gladys.publishCameraImage(cameraIds(serial, channel).device, await snapshot(channel));
  }

  /** Record the connection state; fire the scene trigger when it changed. */
  async function setOnline(online, name, serial) {
    const ids = recorderIds(serial);
    await gladys.publishState(ids.feature(FEATURE.ONLINE), online ? 1 : 0);
    const changed = wasOnline !== undefined && wasOnline !== online;
    wasOnline = online;
    if (changed) {
      // One event per TRANSITION, never one per poll.
      await gladys.publishSceneEvent(CONNECTION_CHANGED_TRIGGER, {
        device: ids.device,
        status: online ? 'online' : 'offline',
        name,
      });
    }
  }

  return {
    config,
    info,
    channelOf,
    snapshot,
    publishSnapshot,

    /** The discovery payload: throws when the device cannot be reached. */
    async buildDevices() {
      const { name, model, serial } = await info();
      const ids = recorderIds(serial);
      const devices = [
        {
          name,
          model: model || undefined,
          external_id: ids.device,
          // Gladys polls once a minute: that is the connection check.
          poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
          features: [
            {
              name: 'Online',
              external_id: ids.feature(FEATURE.ONLINE),
              category: DEVICE_FEATURE_CATEGORIES.SWITCH,
              type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
              min: 0,
              max: 1,
              read_only: true,
              has_feedback: false,
              keep_history: true,
            },
          ],
        },
      ];
      for (let channel = 1; channel <= config.channels; channel += 1) {
        const camIds = cameraIds(serial, channel);
        devices.push({
          name: config.channels === 1 ? name : `${name} - ${channel}`,
          model: model || undefined,
          external_id: camIds.device,
          features: [
            {
              name: 'Image',
              external_id: camIds.feature(FEATURE.IMAGE),
              category: DEVICE_FEATURE_CATEGORIES.CAMERA,
              type: DEVICE_FEATURE_TYPES.CAMERA.IMAGE,
              // No range for an image, but Gladys still requires 0/0.
              min: 0,
              max: 0,
              read_only: true,
              has_feedback: false,
              keep_history: false,
            },
          ],
        });
      }
      return devices;
    },

    /** onPoll: check the device answers, publish the state. */
    async poll(device) {
      let identity;
      try {
        identity = await info();
      } catch (err) {
        // Never reached since the identity was cached: only the first read can
        // fail, and then there is no device id to publish on yet.
        logger.warn(`Poll skipped, device unreachable: ${err.message}`);
        return;
      }
      if (device.external_id !== recorderIds(identity.serial).device) {
        return;
      }
      let online = true;
      try {
        await client.getDeviceInfo();
      } catch (err) {
        logger.warn(`Device not answering: ${err.message}`);
        online = false;
      }
      await setOnline(online, identity.name, identity.serial);
    },

    /** onGetImage: a fresh frame of the camera device. */
    async getImage(device) {
      const channel = await channelOf(device);
      if (channel === undefined) {
        throw new Error(`Unknown camera ${device.external_id}`);
      }
      return snapshot(channel);
    },

    /** Periodic snapshots, so dashboards stay fresh. Returns the cleanup. */
    startPush() {
      const timer = setInterval(async () => {
        for (let channel = 1; channel <= config.channels; channel += 1) {
          try {
            await publishSnapshot(channel);
          } catch (err) {
            logger.warn(`Snapshot of channel ${channel} failed: ${err.message}`);
          }
        }
      }, SNAPSHOT_INTERVAL_MS);
      return () => clearInterval(timer);
    },

    /** Message of the "test the connection" manifest action. */
    async testConnection() {
      try {
        const { name, model, firmware } = await client.getDeviceInfo();
        const detail = [model, firmware].filter(Boolean).join(', ');
        return {
          en: `Connected to ${name}${detail ? ` (${detail})` : ''}.`,
          fr: `Connecté à ${name}${detail ? ` (${detail})` : ''}.`,
          de: `Verbunden mit ${name}${detail ? ` (${detail})` : ''}.`,
          es: `Conectado a ${name}${detail ? ` (${detail})` : ''}.`,
        };
      } catch (err) {
        return {
          en: `Connection failed: ${err.message}`,
          fr: `Échec de la connexion : ${err.message}`,
          de: `Verbindung fehlgeschlagen: ${err.message}`,
          es: `Error de conexión: ${err.message}`,
        };
      }
    },

    /** The connection badge of the widget. */
    async status() {
      try {
        const identity = await client.getDeviceInfo();
        return { online: true, ...identity };
      } catch {
        return { online: false };
      }
    },
  };
}
