# Uniview

Caméras et NVR Uniview en local dans Gladys : images, état de connexion et scènes. Tout reste sur votre réseau domestique.

## Installation

Cherchez **Uniview** dans le store des intégrations externes et cliquez sur **Installer**. Attendez que le conteneur démarre.

## Configuration

Dans l'onglet **Configuration**, saisissez l'**adresse** (IP ou nom d'hôte) de la caméra ou du NVR, le **port**, **HTTPS** si l'appareil l'utilise, l'**identifiant** et le **mot de passe**, et le **nombre de voies** (1 pour une caméra, le nombre de caméras raccordées pour un NVR). Cliquez sur **Tester la connexion** pour vérifier l'accès, puis lancez une recherche dans Gladys pour ajouter les appareils.

L'intégration utilise l'interface LAPI de l'appareil avec l'authentification Digest. Utilisez un compte dédié avec droits de visualisation. Les certificats HTTPS auto-signés sont acceptés. Si les images sont refusées car trop lourdes (150 Ko maximum), baissez la résolution du flux principal de l'appareil.

## Utilisation

La recherche propose un appareil pour la caméra/le NVR (un état _En ligne_ vérifié chaque minute) et un appareil caméra par voie. Les images sont actualisées chaque minute et à la demande depuis les tableaux de bord.

## Scènes et tableaux de bord

- **Déclencheur — Connexion modifiée** : se déclenche quand l'appareil passe hors ligne ou revient en ligne. Filtrez par appareil et par nouvel état ; la scène reçoit `status` et `name`.
- **Action — Prendre une image** : capture une image récente d'une caméra. Sortie : `taken` (vrai/faux).
- **Widget — État Uniview** : connexion, modèle et voies, avec un bouton _Actualiser_.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-uniview/issues).
