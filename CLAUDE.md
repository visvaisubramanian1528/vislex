# Vislex

AI legal-tech tool for CFIUS, sanctions/OFAC, export-control and tariff screening. Built by Visvai Subramanian (UMD student, pre-law). Production: vislex-ai.vercel.app. This is a portfolio project that is also used by real visitors, so the live site must keep working.

## Stack
- `index.html`: the entire frontend in one file (HTML, CSS, and one inline `<script>`, ~5,000 lines). No framework, no build step.
- `api/claude.js`: Vercel serverless proxy to the Anthropic Messages API. The API key lives only in the `ANTHROPIC_API_KEY` env var (local: `.env.local`, which is gitignored).
- `vercel.json`: security headers (CSP, HSTS, etc.). If you add an external script, font, or API, the CSP must be updated or it will be blocked.
- No database, no accounts. Browser localStorage keys: `vislex_history`, `vislex_cicero_chat`, `vislex_settings`.

## Commands
- Run locally: `npx vercel dev` (a live server in its own terminal tab; run other commands in a different tab).
- Preview deploy: `npx vercel`. Production deploy: `npx vercel --prod`. Only when I ask.

## Hard rules
- NEVER commit or print API keys or `.env*` files. This repo is PUBLIC.
- Model is `claude-sonnet-5-5`. Do not send `temperature`, `top_p`, `top_k`, `tool_choice`, prefilled assistant turns, or thinking budgets (the API returns 400). `api/claude.js` rebuilds every request from an allowlist and forces the model, max_tokens, and thinking mode. Do not loosen it without asking me.
- Replies containing web search come back as multiple text blocks. Use only the text after the last non-text block, joined with `''`, never `'\n'`.
- Do not run `git push`, `git commit`, or any deploy unless I ask. Show me a diff first.
- Ask before running terminal commands that change anything.
- Keep patch scripts (`*_patch.py`) out of the repo.

## Features that must keep working (check after every change)
1. Deal Screener (text input only)
2. Live Federal Search (database dropdown, web search, key findings, risk snapshot, next steps, official resource links)
3. Document Analyzer (PDF, DOCX, image upload)
4. Cicero AI assistant (chat panel; explains and drafts; must refuse to give "sign / don't sign" verdicts)
5. CFIUS ownership slider (instant status plus a live analysis on release)
6. Text selection toolbar (Explain, Simplify, Define)
7. History panel, Export PDF, Copy
8. Languages: en, es, fr, de, zh, ar (Arabic is right-to-left). Every visible string must stay translatable.
9. Pages: Tools, About, How It Works, Questions, Privacy, Security. The Privacy page's statements must stay true: if data handling changes, update that page and its translations.
10. Settings, and the "Clear saved data" button.

## Design work (current project: redesign)
Goal: a distinctive, restrained, professional look with purposeful micro-interactions, without losing any feature above. Calm and precise, not flashy. Avoid generic "AI" looks (glowing gradients, glass cards, effects everywhere). Respect `prefers-reduced-motion`. Work on the `redesign` branch only, in small steps, and tell me what to test after each step.

Before any design work, read DESIGN.md and follow its phases.
