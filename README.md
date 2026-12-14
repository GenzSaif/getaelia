# AELIA

Public web version of AELIA, a next-generation AI platform: chat, Writing
Studio, Deep Research (honest AI analysis) and AI Agent plans, powered by
Llama 3.3 70B on Cloudflare Workers AI.

## Run locally

```bash
npm install
npm run build   # static export into out/
```

## Deploy (Cloudflare Pages)

- Build command: `npm run build`
- Build output directory: `out`
- The `functions/` folder provides the `/api/chat` Pages Function.
- Set secret `CLOUDFLARE_API_TOKEN` on the Pages project (Workers AI token).
  It is read only server-side by the function and must never be committed.

Per-visitor conversation, library and settings live in the visitor's own
browser localStorage.
