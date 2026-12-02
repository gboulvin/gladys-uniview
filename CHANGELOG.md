# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.0] - 2026-12-02

### Added

- Local Uniview camera and NVR support over the LAPI interface (Digest authentication, HTTP or HTTPS): connection status device and one camera device per channel, with periodic and on-demand snapshots.
- Scene trigger `connection_changed`, scene action `take_snapshot` and dashboard widget `uniview_status`.
- "Test the connection" action in the Configuration screen.
- Documentation, manifest texts and cover image in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` stays at 0.16.1, already the latest version.

### Removed

- The template demo devices, weather provider, demo scene entries and widget.

[Unreleased]: https://github.com/gboulvin/gladys-uniview/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/gboulvin/gladys-uniview/releases/tag/v1.1.0
