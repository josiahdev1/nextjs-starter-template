# shadcn/ui & Tailwind CSS v4 (Next.js Reference)

> **When to load:** Apply these rules **only when `components.json` or `shadcn/ui` (`components/ui/`) is detected** in the target project.

---

## 1. `shadcn/ui`-First Rule (When `shadcn/ui` Is Present)

1. **Compose Installed Primitives (`@/components/ui/*`)**:
   - Build cards, buttons, badges, alerts, separators, tables, tabs, dialogs, dropdowns, inputs, tooltips, skeletons, and empty states from installed primitives in `components/ui/`:
     - Layout & Surfaces: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `CardAction`, `Separator`, `ScrollArea`, `ResizablePanelGroup`, `Tabs`, `Accordion`, `Collapsible`, `Sheet`, `Drawer`, `Sidebar`
     - Actions & Navigation: `Button`, `ButtonGroup`, `DropdownMenu`, `NavigationMenu`, `Breadcrumb`, `Pagination`, `Command`, `Toggle`, `ToggleGroup`
     - Data Display & Status: `Badge`, `Alert`, `AlertTitle`, `AlertDescription`, `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `Avatar`, `Progress`, `Skeleton`, `Spinner`, `Empty`, `Kbd`, `Tooltip`, `HoverCard`
     - Forms & Inputs: `Input`, `InputGroup`, `InputOTP`, `Textarea`, `Select`, `NativeSelect`, `Checkbox`, `RadioGroup`, `Switch`, `Slider`, `Calendar`, `Label`, `Field`
2. **Avoid Raw HTML Substitutes**:
   - Do not hand-code raw `<button>`, `<input>`, `<select>`, `<textarea>`, custom badge `<span>` pills, or custom bordered `<div>` cards with ad-hoc Tailwind classes when an equivalent `shadcn/ui` primitive is installed.
   - For Next.js `<Link>` styled as a button or badge, use the component's `asChild` (Radix) or `render` (Base UI) prop matching the project's installed `shadcn/ui` version.
3. **CLI Installation**:
   - Inspect `components/ui/` first; if a needed primitive is missing, install it with `npx shadcn@latest add <component>`.

---

## 2. Card & Grid Layout Guardrails (Prevent Cramped Headers & Clipped Badges)

Multi-column grids (`md:grid-cols-2`, `lg:grid-cols-3`, `lg:grid-cols-4`) constrain card width (`~260px–320px`). Prevent narrow 1–2 word title columns and clipped badges:

1. **Never Crowd Icon + Long Title + Badge on One Row**:
   - Do not place an icon, a multi-word title, and a status badge on a single horizontal flex row when the title can exceed 20 characters.
2. **Standard 2-Row `<CardHeader>` Pattern**:
   - **Row 1 (Metadata Row)**: Icon container (`size-9 rounded-lg border bg-muted/50 flex items-center justify-center`) on the left, `<Badge variant="secondary" className="shrink-0">` on the right inside `flex items-center justify-between gap-2`.
   - **Row 2 (Full-Width Title)**: Place `<CardTitle className="pt-3 text-base leading-snug">` on its own line below the metadata row.
3. **Equal-Height Cards (`flex h-full flex-col`)**:
   - Apply `className="flex h-full flex-col"` on `<Card>` inside CSS grids, `className="flex-1"` on `<CardContent>`, and `flex flex-wrap gap-1.5 pt-0` on `<CardFooter>` so footers align across rows.

```tsx
<Card className="flex h-full flex-col">
  <CardHeader>
    <div className="flex items-center justify-between gap-2">
      <div className="bg-muted/50 flex size-9 items-center justify-center rounded-lg border">
        <Package className="text-primary size-4" />
      </div>
      <Badge variant="secondary" className="shrink-0">
        Active
      </Badge>
    </div>
    <CardTitle className="pt-3 text-base leading-snug">
      Orders Overview
    </CardTitle>
  </CardHeader>
  <CardContent className="flex-1">
    <CardDescription className="text-xs leading-relaxed">
      Track pending fulfillments, shipping SLAs, and return requests in one view.
    </CardDescription>
  </CardContent>
  <CardFooter className="flex flex-wrap gap-1.5 border-t-0 bg-transparent pt-0">
    <Badge variant="outline" className="font-mono text-[11px]">
      orders
    </Badge>
  </CardFooter>
</Card>
```

---

## 3. OKLCH Tokens, Canonical Tailwind v4 & Responsive Polish

1. **Semantic OKLCH Tokens**:
   - Use theme tokens from `globals.css`: `bg-background`, `text-foreground`, `bg-card`, `text-card-foreground`, `text-muted-foreground`, `border-border`, `bg-muted/50`, `bg-primary`, `text-primary-foreground`, and `text-destructive`.
   - Avoid hard-coded hex values inside themed sections so light and dark modes preserve contrast.
2. **Canonical Tailwind CSS v4 Syntax**:
   - Use percentage opacities (`/10`, `/50`, `/80`) instead of bracket decimals (`/[.10]`).
   - Use standard 4px scale spacing (`size-9`, `gap-1.5`, `p-6`) instead of arbitrary pixel brackets.
   - Include `whitespace-nowrap` and `shrink-0` on badges and icon buttons.
3. **Zero Horizontal Overflow (`360px` → `1440px`)**:
   - Wrap multi-badge or multi-button toolbars in `flex flex-wrap items-center gap-2`.
   - Use `<Table>` (with `overflow-x-auto`) or `min-w-0 truncate` on long identifiers and URLs.
4. **Server Component First**:
   - Keep Next.js pages and layouts as React Server Components by default; isolate interactive browser APIs and client state into leaf `"use client"` components.
