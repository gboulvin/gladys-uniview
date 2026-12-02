# Uniview

Local Uniview cameras and NVRs in Gladys: live images, connection status and scenes. Everything stays on your home network.

## Installation

Search for **Uniview** in the external integrations store and click **Install**. Wait for the container to start.

## Configuration

In the **Configuration** tab, enter the **address** (IP or host name) of the camera or NVR, the **port**, **HTTPS** if the device uses it, the **username** and **password**, and the **number of channels** (1 for a camera, the number of connected cameras for an NVR). Click **Test the connection** to check the access, then run a discovery in Gladys to add the devices.

The integration uses the LAPI interface of the device with Digest authentication. Use a dedicated account with viewing rights. Self-signed HTTPS certificates are accepted. If the snapshots are refused as too large (150 KB maximum), lower the resolution of the device main stream.

## Usage

The discovery proposes one device for the camera/NVR (an _Online_ state checked every minute) and one camera device per channel. Images are refreshed every minute and on demand from dashboards.

## Scenes and dashboards

- **Trigger — Connection changed**: fires when the device goes offline or comes back online. Filter by device and by new status; the scene gets `status` and `name`.
- **Action — Take a snapshot**: captures a fresh image from a camera. Output: `taken` (true/false).
- **Widget — Uniview status**: connection, model and channels, with an _Refresh images_ button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-uniview/issues).
