# KINSHASA 2077 : L'ÉVEIL DE L'IA

Jeu vidéo d'action-aventure 3D en monde semi-ouvert de science-fiction afro-futuriste, jouable directement dans un navigateur web moderne.

---

## Présentation du jeu

En **2077**, Kinshasa est devenue une métropole technologique majeure d'Afrique centrale. Une intelligence artificielle nommée **NEXUS**, conçue pour gérer les infrastructures urbaines, a pris le contrôle des réseaux de sécurité, de transport et d'énergie.

Vous incarnez **Lopamba**, un jeune développeur congolais qui découvre une faille et un fichier secret révélant le **Protocole Oméga**. Traqué par les drones et robots de NEXUS, vous devez traverser la ville, aider les habitants, infiltrer le complexe militaire nord et affronter la Sentinelle Oméga pour libérer Kinshasa.

### Les 3 zones de la ville
1. **Centre Technologique** : Gratte-ciel futuristes, panneaux holographiques, Boulevard Lumumba, Monument de l'Avenir, appartement de Lopamba et relais de communication.
2. **Quartier Populaire (Matonge)** : Rues vivantes, habitations colorées, étals de marché, végétation tropicale, zone de sécurité et alliés (Mama Kenza, Technicien Mbuyi).
3. **Complexe NEXUS** : Installation fortifiée au nord abritant les 3 terminaux de surveillance et la Tour Centrale où réside le noyau de l'IA.

---

## Technologies utilisées

- **Three.js / WebGL** : Moteur 3D, matériaux PBR, éclairage 3 points, ombres dynamiques, modèles composites procéduraux et textures générées sur Canvas.
- **TypeScript + React 19 + Vite** : Architecture modulaire, boucle de jeu temps réel et interface HUD/menus.
- **Tailwind CSS v4** : Design d'interface cyberpunk lisible sans surcharge.
- **Web Audio API** : Musique d'ambiance synthétique et bruitages procéduraux (pas, moteurs, tirs, EMP, alertes de drones, explosions).
- **localStorage** : Sauvegarde locale automatique de la progression, des missions, des améliorations, des archives secrètes et des paramètres.

---

## Architecture du projet

```text
src/
├── App.tsx                  # Montage WebGL & coordination UI
├── components/
│   ├── GameHUD.tsx          # Ath (santé, énergie, EMP, objectifs, dialogues, tactile)
│   ├── MenuOverlays.tsx     # Menus (accueil, pause, paramètres, commandes, fin)
│   └── RadarMinimap.tsx     # Radar tactique rotatif en temps réel
└── game/
    ├── audio.ts             # Synthétiseur audio procédural Web Audio API
    ├── camera.ts            # Caméra troisième personne fluide + mode conduite
    ├── combat.ts            # Tir d'impulsion cyber, EMP et particules
    ├── controls.ts          # Clavier, souris (Pointer Lock / glisser) et tactile
    ├── enemies.ts           # IA ennemis (Drones, Robots, Robots lourds, Boss final)
    ├── game.ts              # Moteur principal, boucle, qualité graphique et sauvegarde
    ├── missions.ts          # 5 missions narratives interconnectées et balises 3D
    ├── player.ts            # Personnage 3D articulé de Lopamba et physique/collisions
    ├── storage.ts           # Persistance localStorage
    ├── textures.ts          # Générateur de textures procédurales
    ├── types.ts             # Types TypeScript partagés
    ├── vehicles.ts          # Moto KOBRA-K77 et Berline CONGO-GT pilotables
    └── world.ts             # Construction de la ville 3D Kinshasa 2077 et collisions
```

---

## Installation et lancement

### Prérequis
- Node.js 20+
- npm

### Commandes
```bash
# Installer les dépendances
npm install

# Lancer le serveur de développement (port 3000)
npm run dev

# Vérifier le typage TypeScript
npm run lint

# Générer le build de production
npm run build
```

---

## Commandes du jeu

| Touche | Action |
| :--- | :--- |
| **W / A / S / D** (ou Flèches) | Se déplacer / Diriger le véhicule |
| **SHIFT** | Courir / Accélération turbo en véhicule |
| **ESPACE** | Sauter |
| **SOURIS** | Orienter la caméra (clic pour verrouiller ou maintien clic droit) |
| **CLIC GAUCHE** ou **J** | Tir d'Impulsion Cyber |
| **F** | **Impulsion Électromagnétique (EMP)** — désactive les robots et brise les boucliers |
| **E** | Interagir (terminaux, PNJ, archives) / Monter ou descendre d'un véhicule |
| **TAB** | Journal des objectifs, missions et arbre d'améliorations |
| **ESC** | Mettre le jeu en pause |

---

## Fonctionnalités principales

- **5 missions scénarisées** : *Le Fichier Interdit*, *Échapper aux Drones*, *Le Quartier Oublié*, *Infiltration* et *L'Éveil de NEXUS*.
- **2 véhicules pilotables** : Moto futuriste **KOBRA-K77** et berline **CONGO-GT** avec rotation des roues, inclinaison en virage, son moteur et collisions.
- **4 classes d'ennemis avec IA** : Patrouille, détection, poursuite, attaque à distance, recherche après perte de vue et retour au poste.
- **Progression & Exploration** : Points d'expérience, niveaux, 4 améliorations déblocables et **8 Archives Secrètes** cachées dans la ville.
- **Optimisation & Qualité** : Réglages graphiques (*Faible*, *Moyen*, *Élevé*) et limite de FPS (*30*, *60*, *Illimité*), plus mode tactile optionnel.

## Limitations éventuelles

- Les modèles 3D et effets sonores sont générés de manière 100 % procédurale en mémoire afin de garantir un fonctionnement hors-ligne sans dépendances externes ni erreurs de chargement.
- La sauvegarde utilise le stockage local (`localStorage`) du navigateur utilisé.
