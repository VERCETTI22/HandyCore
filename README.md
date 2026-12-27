# HandyCore

A premium, conversion-focused landing page for **HandyCore** — a professional
handyman serving Ottawa. Built to feel like a custom agency site: minimal, lots
of white space, soft shadows, rounded corners, and subtle motion.

## Stack

- **Next.js 16** (App Router) + **TypeScript**
- **Tailwind CSS v4** (design tokens live in `src/app/globals.css`)
- **Framer Motion** — scroll reveals, button ripple, booking form transitions
- **Radix UI** — accessible FAQ accordion
- **lucide-react** — icons
- **Archivo** (headings, widened with its width axis) + **Manrope** (body)

## Getting started

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
```

## Design system

All tokens are defined once in `src/app/globals.css` under `@theme`:

| Token | Value | Usage |
| --- | --- | --- |
| `--color-brand` | `#F4B400` | Primary yellow (`bg-brand`, `text-brand`) |
| `--color-ink` | `#14171A` | Dark (`bg-ink`, `text-ink`) |
| `--color-paper` | `#FFFFFF` | Background |
| `--color-surface` | `#F4F5F6` | Secondary surface |
| `--color-text` | `#23282D` | Body text |

Radii are 14–32px (`rounded-2xl` … `rounded-4xl`), with a soft two-layer shadow
system (`shadow-soft`, `shadow-lift`).

## Editing content

**All copy, services, reviews, and FAQs live in one file:**
[`src/lib/content.ts`](src/lib/content.ts).

Update the `business` object there to change the phone number, email, hours, and
service area — those values feed the navbar, hero, CTA, footer, and SEO schema.

Prices and tasks live in [`src/lib/order-catalog.ts`](src/lib/order-catalog.ts).
The price list on the page, the booking form and the order email all read it.

## Booking form

`src/components/order/` holds the form. Any button can open it:

```tsx
<OrderButton preset={{ categorySlug: "tv-mounting", taskIndex: 0 }} />
```

- Four steps: job, details, where and when, contact and review.
- Closing the form keeps what was typed. It also survives a reload through
  `sessionStorage`, except for photos, and is cleared once the request is sent.
- Photos are compressed in the browser as they are added. The host rejects
  request bodies over 4.5 MB, see `src/lib/compress-image.ts`.

## Folder structure

```
src/
  app/                  # pages, metadata, /api/order
  components/
    layout/             # navbar, footer, mobile booking bar
    order/              # booking form
    sections/           # home page sections
    ui/                 # button, container, logo, reveal, accordion
  lib/
    content.ts          # site copy and business details
    order-catalog.ts    # services, tasks and prices
```
