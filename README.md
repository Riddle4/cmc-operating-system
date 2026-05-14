# CMC AI Operating System

Cockpit cloud securise pour les agents IA du Centre de Magie de la Cote.

## Agents

- Echo: gestion des e-mails par l'IA
- Spectra: analyse du marche par l'IA
- Nova: community manager par l'IA

## Configuration

Copier les variables de `.env.example` dans l'environnement cloud:

- `CMC_OS_PASSWORD`: code d'acces au cockpit
- `CMC_SESSION_SECRET`: secret long et aleatoire pour signer les sessions
- `ECHO_URL`: URL directe de la fonctionnalite Echo
- `SPECTRA_URL`: URL directe de la fonctionnalite Spectra
- `NOVA_URL`: URL directe de Nova

Par defaut, Echo et Spectra pointent vers la meme app Render, mais ils sont separes dans le cockpit pour pouvoir recevoir des URLs distinctes des que la source technique expose des routes specialisees.

## Local

```bash
npm install
CMC_OS_PASSWORD=cmc-ai-local npm run dev
```

Puis ouvrir `http://localhost:3000`.
