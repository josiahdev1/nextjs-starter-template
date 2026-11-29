# Next.js 16 Starter Pack — Local Skill Overrides

This file is preserved across upstream `npm run skills:sync` updates from [`josiahdev1/josiah-dev-skills`](https://github.com/josiahdev1/josiah-dev-skills). Whenever an upstream skill in `.agent/skills/` differs from this repository's conventions, **`AGENTS.md` and these starter overrides take precedence**.

## 1. Next.js 16 Runtime & Routing (`src/proxy.ts`)
- **Session Proxy (Not Middleware)**: Next.js 16 renamed `middleware.ts` to `src/proxy.ts`. Supabase SSR session refresh runs through `src/proxy.ts` → `src/lib/supabase/proxy.ts`.
- **Linting**: Never use `next lint` (removed in Next.js 16). Always run `npm run lint` (`eslint .` with flat config in `eslint.config.mjs`).
- **Supabase Clients**: Use `src/lib/supabase/client.ts` (`createBrowserClient`) and `src/lib/supabase/server.ts` (`createServerClient`), not `src/utils/supabase/*`.

## 2. Tailwind CSS v4 & OKLCH Theme Tokens
- **CSS-First Setup**: Tokens live in `src/app/globals.css` using OKLCH light (`:root`) and dark (`.dark`) variables plus `tw-animate-css`.
- **Canonical Classes Only**: Never write arbitrary bracket opacities (`bg-black/[.08]`) or 4px-multiple pixel brackets (`w-[100px]`, `h-[14px]`). Always use canonical percentage opacities (`bg-black/8`) and standard scale utilities (`w-25`, `h-3.5`).
- **Typography**: `Poppins` via `next/font/google` is mapped to `--font-sans` in `src/app/layout.tsx`.

## 3. shadcn/ui (`base-nova`, 63 Pre-Installed Components)
- **Style & Primitives**: `components.json` uses the `base-nova` style backed by `@base-ui/react` with **63 pre-installed primitives** in `src/components/ui/`.
- **Mandatory shadcn/ui First Rule**: Always compose UI using `@/components/ui/*` (`Card`, `Badge`, `Button`, `Separator`, `Alert`, `Table`, `Tabs`, etc.) and merge classes with `cn()` from `src/lib/utils.ts`.
- **Card & Grid Guardrails**: In multi-column cards, place the icon and `<Badge>` on a top row (`flex items-center justify-between gap-2`) and `<CardTitle className="pt-3 text-base leading-snug">` on its own full-width line below, with `<Card className="flex h-full flex-col">` and `<CardContent className="flex-1">`.
- **Adding Components**: Use `npx shadcn@latest add <component>` only; avoid casual edits to `src/components/ui/*` to prevent conflicts with `.github/workflows/update-shadcn.yml`.

## 4. Ticket Workflow & Local Audits
- **Automatic Ticket-First Workflow**: Follow `.agent/rules/ticket-workflow.md` and `/ticket` on branch `dev`. Local tickets in `tickets/` are git-ignored via `tickets/.gitignore`.
- **Security & UI/UX Audit Reports**: `docs/reports/` is git-ignored in `.gitignore` so running `Run A` / `Run B` audits never accidentally commits vulnerability reports.
