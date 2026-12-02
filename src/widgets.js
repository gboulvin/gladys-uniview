// -----------------------------------------------------------------------------
// Dashboard widgets: declarative content rendered by the Gladys core.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'widgets' });

export const UNIVIEW_STATUS_WIDGET = 'uniview_status';
const ACTIONS = { REFRESH_SNAPSHOTS: 'refresh_snapshots' };

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const WIDGETS = {
  [UNIVIEW_STATUS_WIDGET]: {
    async get(site) {
      logger.debug(`onWidgetGet <- ${UNIVIEW_STATUS_WIDGET}`);
      const status = await site.status();
      const items = [
        {
          label: text('Connection', 'Connexion', 'Verbindung', 'Conexión'),
          icon: 'wifi',
          value: status.online
            ? text('Online', 'En ligne', 'Online', 'En línea')
            : text('Offline', 'Hors ligne', 'Offline', 'Sin conexión'),
          color: status.online ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
        },
      ];
      if (status.online) {
        if (status.model) {
          items.push({
            label: text('Model', 'Modèle', 'Modell', 'Modelo'),
            icon: 'video',
            value: status.model,
            color: WIDGET_COLORS.NEUTRAL,
          });
        }
        items.push({
          label: text('Channels', 'Voies', 'Kanäle', 'Canales'),
          icon: 'camera',
          value: String(site.config.channels),
          color: WIDGET_COLORS.NEUTRAL,
        });
      }
      return {
        ttl_seconds: 60,
        components: [
          { type: 'status', items },
          {
            type: 'button',
            label: text('Refresh images', 'Actualiser', 'Aktualisieren', 'Actualizar'),
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH_SNAPSHOTS, params: {} },
          },
        ],
      };
    },

    async action(site, { actionKey }) {
      logger.info(`onWidgetAction <- ${UNIVIEW_STATUS_WIDGET}.${actionKey}`);
      if (actionKey !== ACTIONS.REFRESH_SNAPSHOTS) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      for (let channel = 1; channel <= site.config.channels; channel += 1) {
        await site.publishSnapshot(channel);
      }
      return text(
        'Images refreshed.',
        'Images actualisées.',
        'Bilder aktualisiert.',
        'Imágenes actualizadas.',
      );
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
