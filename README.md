# NexusAI — Multi-Model BYOK AI Chat for Google Sites & iPad

A single-page **React + Vite + Tailwind CSS** multi-model AI workspace crafted to embed cleanly inside a **Google Sites** `<iframe>` (`h-dvh`, zero outer scrollbars, touch-friendly iPad ergonomics) with **no forced sign-in**.

## Key Features
- **Bring Your Own Key (BYOK) Multi-Model Hub**: Connect **Google Gemini**, **OpenAI (ChatGPT)**, **Anthropic Claude**, **OpenRouter**, **xAI Grok**, **DeepSeek**, **Groq**, or any **Custom / Paid Gateway (e.g., Neon / LiteLLM)** via API keys. Includes a built-in **Demo Mode** for instant previewing with zero API key.
- **Same-Origin Vercel Proxy (`/api/proxy`)**: Includes an optional Vercel Edge streaming proxy toggle in **Settings → API Keys** so restricted iPad networks or CORS-limited endpoints can route through your own Vercel deployment.
- **Sidebar Workspace**:
  - **New Chat** button (`Cmd/Ctrl+K`)
  - **Projects** folders with custom icons, colors, and project-level system instructions
  - **Plugins & Tools** (NotebookLM Source Grounding, Code Architect, Study Tutor, Visual Mapper, Executive Brief, Wikipedia Quick Context, Local Math Evaluator, plus Custom Plugins)
  - **Conversation History** grouped by Pinned / Today / Yesterday / Earlier with instant single-click access, search, rename, pin, move to project, and Markdown export
- **NotebookLM-Style Sources / Knowledge Base Drawer**:
  - Upload `.pdf`, `.txt`, `.md`, `.csv`, `.json` files (client-side PDF parsing via `pdfjs-dist` with no external CDN worker) or paste raw text
  - Toggle individual sources on/off per chat, project, or globally
  - Live token estimate meter & one-click synthesis prompts
- **Chat Experience**:
  - Real-time SSE streaming Markdown with syntax-highlighted code blocks, live HTML/SVG code preview, and KaTeX math rendering
  - Model selector & controllable **Thinking Effort** (`Off`, `Low`, `Medium`, `High`, `Max`) with collapsible **Thought Process** traces
  - **Send / Interrupt** (`AbortController`) stop button, image/file attachments, inline message editing, regenerate, and read-aloud
- **Customizable Themes & Settings**:
  - Themes inspired by **ChatGPT**, **Claude**, **Gemini**, **Neon Prism**, **Midnight OLED**, and **Nordic Slate** (Dark / Light / Auto) + custom accent colors, fonts, and sizes
  - Optional local profile & optional iPad PIN lock (never forced)
  - Iframe-resilient `localStorage` wrapper + JSON export/import backup

## Local Development
```bash
npm install
npm run dev
```

## Deploy to Vercel & Embed in Google Sites
1. Push this folder to a **GitHub** repository.
2. Import the repository in **Vercel** (framework preset: **Vite**; build command: `npm run build`; output directory: `dist`).
3. Deploy — `vercel.json` automatically configures `Content-Security-Policy: frame-ancestors *;` and `/api/proxy`.
4. Open **Google Sites** → **Insert** → **Embed** → **By URL** → paste your `https://your-app.vercel.app` URL → choose **Whole page** / resize the embed block to full width and height.
