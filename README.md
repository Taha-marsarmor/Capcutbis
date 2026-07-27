# Cadence

Application web de montage photo synchronisé à la musique, inspirée de CapCut.

## Concept

1. Importez une sélection de photos  
2. Choisissez une musique (pistes démo ou fichier audio)  
3. L’IA détecte le BPM / les beats et compose un montage stylé  
4. Prévisualisez, changez de style, exportez en vidéo WebM  

## Lancer

```bash
npm install
npm run dev
```

Build production :

```bash
npm run build
npm run preview
```

## Fonctionnalités

- Détection de rythme (Web Audio API) ou pistes démo procédurales
- Styles CapCut-like : Viral, Cinématique, Pulse, Rêve, Hype
- Transitions : zoom punch, flash, whip, Ken Burns, slide, blur pop
- Timeline beats + plans
- Export vidéo (MediaRecorder, format WebM)

Tout tourne dans le navigateur — aucun compte, aucun serveur backend.
