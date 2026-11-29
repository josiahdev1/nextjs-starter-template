---
name: supabase-realtime-data
description: "Supabase Realtime subscriptions (postgres_changes, Broadcast, Presence), authorized channel filters, @supabase/ssr client helpers, and reconnect/fallback patterns. Use when implementing or auditing live Realtime channels."
metadata:
  author: "Supabase & Josiah Danielle Gallenero (Josiah)"
  upstream: "https://github.com/supabase/agent-skills"
---

# Supabase Realtime & SSR Data Synchronization

Guidance for building secure, resilient Realtime subscriptions and `@supabase/ssr` client helpers in **Next.js (App Router)** + **Supabase** applications.

---

## 1. Environment Variables & SSR Client Setup

- Follow canonical secret quarantine (`NEXT_PUBLIC_*` vs. `SUPABASE_SERVICE_ROLE_KEY`) and server-side `getUser()` rules in [../engineering-skills/SKILL.md](../engineering-skills/SKILL.md) and [../supabase/SKILL.md](../supabase/SKILL.md).
- **Public Client Variables**: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
- **Standard `@supabase/ssr` Client Utilities**:
  - **Browser Client** (`src/utils/supabase/client.ts` or `src/lib/supabase/client.ts`): `createBrowserClient` for client components and Realtime channels.
  - **Server Client** (`src/utils/supabase/server.ts` or `src/lib/supabase/server.ts`): `createServerClient` with `cookies()` from `next/headers`.
  - **Session Refresh Middleware / Proxy** (`src/utils/supabase/middleware.ts` invoked via `src/middleware.ts` or Next.js 16 `src/proxy.ts`): refreshes auth cookies so SSR and Realtime receive valid JWTs.

---

## 2. Authorized Realtime Channels & Subscription Filters

Realtime `postgres_changes` respects Postgres Row-Level Security (RLS), while Broadcast and Presence require explicit channel authorization (`realtime.messages` RLS or private channels). Always enforce both database-level and subscription-level scoping:

1. **Require RLS on Every Published Table**:
   - Never add a table to the `supabase_realtime` publication unless RLS is enabled with explicit `SELECT` policies scoped to the authenticated user or tenant (`(select auth.uid()) = user_id` or tenant membership).
   - Avoid overly permissive `USING (true)` policies on sensitive tables; Realtime will only deliver change events for rows the subscriber's JWT is allowed to `SELECT`.
2. **Use Explicit Server-Side Subscription Filters**:
   - Narrow `postgres_changes` listeners with explicit `filter` predicates (e.g., `filter: "tenant_id=eq.${tenantId}"` or `filter: "user_id=eq.${userId}"`) to reduce fan-out, prevent unnecessary event processing, and align with indexed columns.
   - Use private channels (`{ config: { private: true } }`) for Broadcast and Presence whenever payloads contain tenant- or user-scoped state, backed by RLS policies on `realtime.messages`.
3. **Authenticate Before Subscribing**:
   - Verify the active user session before opening authenticated channels, and call `supabase.realtime.setAuth(accessToken)` when rotating or refreshing tokens on long-lived clients.

```ts
"use client";

import { useEffect } from "react";
import { createBrowserClient } from "@supabase/ssr";

export function useScopedRealtime(tenantId: string, onEvent: (payload: unknown) => void) {
  useEffect(() => {
    if (!tenantId) return;
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    const channel = supabase
      .channel(`tenant:${tenantId}:tasks`, { config: { private: true } })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => onEvent(payload)
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [tenantId, onEvent]);
}
```

---

## 3. Resilience, Cleanup & SSR Hydration

- **Initial SSR Data + Live Patching**: Hydrate initial state from a React Server Component (authenticated via `supabase.auth.getUser()`) and apply incremental Realtime deltas in a leaf `"use client"` component.
- **Mandatory Cleanup**: Always invoke `supabase.removeChannel(channel)` inside the `useEffect` cleanup function to prevent duplicate listeners, memory leaks, and connection exhaustion.
- **Graceful Fallback**: Handle `CHANNEL_ERROR`, `TIMED_OUT`, and `CLOSED` subscription states cleanly—falling back to initial SSR data or bounded revalidation without throwing uncaught exceptions or spinning in tight reconnect loops.
- **Event Integrity**: Drive live logs, notifications, and activity feeds from actual database mutations or verified server events—never synthetic client-side random loops in production.

---

## Related Skills
- Master Router: [../SKILL.md](../SKILL.md)
- Supabase Auth, RLS & Security Checklist: [../supabase/SKILL.md](../supabase/SKILL.md)
- Postgres Indexing, RLS & Connection Pooling: [../supabase-postgres-best-practices/SKILL.md](../supabase-postgres-best-practices/SKILL.md)
- Next.js Engineering Standards: [../engineering-skills/SKILL.md](../engineering-skills/SKILL.md)
- Security Audit & Verification Pipeline: [../security-audit/SKILL.md](../security-audit/SKILL.md)
