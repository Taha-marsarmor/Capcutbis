# Cadence

Application web de montage photo synchronisé à la musique, inspirée de CapCut.

## Où est l’app ?

1. Clone le repo / ouvre la branche `cursor/cadence-capcut-app-89b8`
2. Lance en local :

```bash
npm install
cp .env.example .env   # optionnel, pour Spotify
npm run dev
```

Puis ouvre **http://127.0.0.1:5173/**

## Concept

1. Importez une sélection de photos  
2. Choisissez une musique (Spotify, pistes démo, ou fichier audio)  
3. L’IA détecte le BPM / les beats et compose un montage stylé  
4. Prévisualisez, changez de style, exportez en vidéo WebM  

## Spotify

1. Crée une app sur [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Ajoute le **Redirect URI** : `http://127.0.0.1:5173/` (et ton URL de prod en HTTPS)
3. Copie le **Client ID** dans `.env` :

```bash
VITE_SPOTIFY_CLIENT_ID=ton_client_id
```

4. Relance `npm run dev`, ouvre le studio → onglet **Spotify** → connexion

Tu peux ensuite parcourir tes Top titres, Likés, Récents, Playlists, ou rechercher.

> Note : Spotify ne permet plus d’exporter le morceau entier aux nouvelles apps. Cadence utilise un aperçu ~30 s (Spotify ou fallback) pour analyser le rythme et générer le montage.

## Build

```bash
npm run build
npm run preview
```

## Fonctionnalités

- Connexion Spotify (OAuth PKCE)
- Détection de rythme (Web Audio API) + pistes démo
- Styles CapCut-like : Viral, Cinématique, Pulse, Rêve, Hype
- Transitions : zoom punch, flash, whip, Ken Burns, slide, blur pop
- Timeline beats + plans
- Export vidéo (MediaRecorder, WebM)
