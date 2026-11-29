# Uma Aventura Onde o Sol Não Alcança

Aventura RPG em 3D no navegador (React + Three.js + Vite), com modo co-op e arena PvP.

## Rodar localmente

```bash
npm install
npm run dev
```

Abre em http://localhost:5173.

## Build

```bash
npm run build     # gera dist/public
npm run preview   # serve o build
```

## Configuração

Crie um arquivo `.env` na raiz:

```
VITE_CLERK_PUBLISHABLE_KEY=pk_...
```

- `API_URL`: servidor da API (co-op, PvP e rankings). Padrão: `http://localhost:8080`.
- `PORT` e `BASE_PATH`: opcionais (padrão `5173` e `/`).

## Android (Capacitor)

```bash
npm run android:sync
```
