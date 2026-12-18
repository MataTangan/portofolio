<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## UI & Visual Design Rules

- **NEVER use rounded containers** (no `border-radius` / `rounded-*` classes on containers, cards, panels, buttons, inputs, modals, etc.) unless explicitly stated by the user.
- **NEVER underline text** (no `underline` / `text-decoration: underline` on any text, links, or active nav items) unless explicitly stated by the user.
- Follow a sharp, utilitarian aesthetic inspired by the **Zed IDE** UI (0px corners, crisp borders, high-utility layout).
