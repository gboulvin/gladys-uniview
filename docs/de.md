# Uniview

Lokale Uniview-Kameras und NVRs in Gladys: Bilder, Verbindungsstatus und Szenen. Alles bleibt in Ihrem Heimnetzwerk.

## Installation

Suchen Sie im Store der externen Integrationen nach **Uniview** und klicken Sie auf **Installieren**. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Geben Sie im Tab **Konfiguration** die **Adresse** (IP oder Hostname) der Kamera oder des NVR, den **Port**, **HTTPS** falls das Gerät es nutzt, **Benutzername** und **Passwort** sowie die **Anzahl der Kanäle** ein (1 für eine Kamera, die Anzahl angeschlossener Kameras für einen NVR). Klicken Sie auf **Verbindung testen** und starten Sie dann in Gladys die Suche, um die Geräte hinzuzufügen.

Die Integration nutzt die LAPI-Schnittstelle des Geräts mit Digest-Authentifizierung. Verwenden Sie ein eigenes Konto mit Leserechten. Selbstsignierte HTTPS-Zertifikate werden akzeptiert. Werden Bilder als zu groß abgelehnt (maximal 150 KB), verringern Sie die Auflösung des Hauptstreams.

## Nutzung

Die Suche bietet ein Gerät für Kamera/NVR (ein Status _Online_, jede Minute geprüft) und ein Kameragerät pro Kanal. Die Bilder werden jede Minute und auf Anfrage aus Dashboards aktualisiert.

## Szenen und Dashboards

- **Auslöser — Verbindung geändert**: wird ausgelöst, wenn das Gerät offline geht oder wieder online kommt. Filter nach Gerät und neuem Status; die Szene erhält `status` und `name`.
- **Aktion — Bild aufnehmen**: nimmt ein aktuelles Bild einer Kamera auf. Ausgabe: `taken` (wahr/falsch).
- **Widget — Uniview-Status**: Verbindung, Modell und Kanäle mit der Schaltfläche _Aktualisieren_.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-uniview/issues).
