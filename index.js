// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The Uniview
// logic lives in src/ (client, site, scenes, widgets). Handlers are registered
// BEFORE connect(). The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR from the environment on its own.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { isConfigured, normalizeConfig } from './src/config.js';
import { createSite } from './src/site.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current site (rebuilt on every config change) and its push cleanup.
let site = createSite(gladys, normalizeConfig());
let stopPush = () => {};

const NOT_CONFIGURED = {
  en: 'Fill in the address and password of the device.',
  fr: "Renseignez l'adresse et le mot de passe de l'appareil.",
  de: 'Geben Sie Adresse und Passwort des Geräts ein.',
  es: 'Indique la dirección y la contraseña del dispositivo.',
};

// Discovery: Gladys asks for the list of devices.
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(await site.buildDevices());
});

// Polling: the recorder device is the connection check.
gladys.onPoll((device) => site.poll(device));

// Camera: a FRESH image on demand (dashboard live view, chat intent).
gladys.onGetImage((device) => site.getImage(device));

// Manifest action: test the connection from the Configuration screen.
gladys.onAction('test_connection', () => {
  if (!isConfigured(site.config)) {
    return NOT_CONFIGURED;
  }
  return site.testConnection();
});

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(site, { fields }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, () => widget.get(site));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(site, { actionKey, params, settings }),
  );
}

// (Re)build the site from a config, publish the devices, start the snapshots.
async function start(rawConfig) {
  stopPush();
  stopPush = () => {};
  site = createSite(gladys, normalizeConfig(rawConfig));
  if (!isConfigured(site.config)) {
    await gladys.setConnectionStatus(false, NOT_CONFIGURED);
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await site.buildDevices());
    stopPush = site.startPush();
    await gladys.setConnectionStatus(true);
  } catch (err) {
    // Never log the config: it holds the password.
    logger.error(`Cannot reach the Uniview device: ${err.message}`);
    await gladys.setConnectionStatus(false, {
      en: `Cannot reach the device: ${err.message}`,
      fr: `Appareil injoignable : ${err.message}`,
      de: `Gerät nicht erreichbar: ${err.message}`,
      es: `Dispositivo inaccesible: ${err.message}`,
    });
  }
  refreshWidgets(gladys);
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  await start(newConfig);
});

gladys.on('connected', async () => {
  try {
    await start(await gladys.getConfig());
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.on('disconnected', () => {
  stopPush();
  stopPush = () => {};
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  stopPush();
});

logger.info('Starting the Uniview integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
