import {
  Hammer,
  PaintRoller,
  DoorClosed,
  Tv,
  Wrench,
  ShieldCheck,
  Wallet,
  Sparkles,
  Clock,
  Smile,
  Zap,
  type LucideIcon,
} from "lucide-react";

/* ---- Business details (edit these to update the site) ------------- */
export const business = {
  name: "HandyCore",
  tagline: "Professional Handyman Services in Ottawa",
  phoneDisplay: "(343) 630-1499",
  phoneHref: "tel:+13436301499",
  email: "info@handycore.co",
  area: "Ottawa & surrounding areas",
  hours: "Mon–Sun · 8am–8pm",
  /** the same hours for search engines (schema.org) — change both together */
  hoursSchema: "Mo-Su 08:00-20:00",
};

/* ---- Navigation --------------------------------------------------- */
export const navLinks = [
  { label: "Services & prices", href: "/#services" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Projects", href: "/#projects" },
  { label: "FAQ", href: "/#faq" },
  { label: "Contact", href: "/#contact" },
];

/* ---- Trust facts under the hero ----------------------------------- */
export const heroStats: { icon: LucideIcon; value: string; label: string }[] = [
  { icon: Smile, value: "100+", label: "happy customers" },
  { icon: ShieldCheck, value: "Fully", label: "insured and vetted" },
  { icon: Zap, value: "Same week", label: "availability" },
];

/* ---- Services ----------------------------------------------------- */
export type Service = {
  icon: LucideIcon;
  title: string;
  blurb: string;
  /** matches a slug in order-catalog.ts to open the ordering flow */
  slug: string;
};

export const services: Service[] = [
  {
    icon: Hammer,
    title: "Furniture Assembly",
    blurb: "Flat-pack, wardrobes and shelving built solid, square and level.",
    slug: "furniture-assembly",
  },
  {
    icon: PaintRoller,
    title: "Painting",
    blurb: "Clean lines, even coats and tidy edges — rooms that look new.",
    slug: "painting",
  },
  {
    icon: DoorClosed,
    title: "Door Repair",
    blurb: "Sticking, sagging or squeaking doors adjusted and made right.",
    slug: "door-repair",
  },
  {
    icon: Tv,
    title: "TV Mounting",
    blurb: "Securely mounted, cables tucked away, perfectly straight.",
    slug: "tv-mounting",
  },
  {
    icon: Wrench,
    title: "General Repairs",
    blurb: "The odd jobs and small fixes that never seem to get done.",
    slug: "general-repairs",
  },
];

/* ---- Why choose HandyCore ----------------------------------------- */
export const reasons: { icon: LucideIcon; title: string; blurb: string }[] = [
  {
    icon: ShieldCheck,
    title: "Reliable",
    blurb: "We show up when we say we will and do exactly what we promised.",
  },
  {
    icon: Wallet,
    title: "Affordable",
    blurb: "Honest, upfront pricing you approve before any work begins.",
  },
  {
    icon: Sparkles,
    title: "Clean work",
    blurb: "We tidy as we go and leave your home cleaner than we found it.",
  },
  {
    icon: Clock,
    title: "On time",
    blurb: "Punctual arrivals and real respect for your schedule.",
  },
];

/* ---- How it works ------------------------------------------------- */
export const steps: { title: string; blurb: string }[] = [
  {
    title: "Send the job",
    blurb:
      "Pick it from the price list or describe it in your own words. Photos help us quote it accurately.",
  },
  {
    title: "We confirm price and time",
    blurb:
      "You get an honest, no-obligation quote the same day. Nothing starts until you approve it.",
  },
  {
    title: "Job done, then you pay",
    blurb:
      "We do the work, tidy up and check it with you. Pay by e-transfer, credit card or cash.",
  },
];

/* ---- FAQ ---------------------------------------------------------- */
export const faqs: { q: string; a: string }[] = [
  {
    q: "How much do you charge?",
    a: "Every home and job is a little different, so we quote each one up front with no hidden fees. Most small jobs start around $80, and you'll always approve the price before we begin.",
  },
  {
    q: "Do you bring your own tools?",
    a: "Always. We arrive fully equipped with professional tools and standard fixings, so there's nothing you need to buy, supply or prepare in advance.",
  },
  {
    q: "Can I book evenings?",
    a: "Yes. Alongside daytime slots, we keep evening and select weekend appointments open so we can work around your schedule, not the other way around.",
  },
  {
    q: "How do I pay?",
    a: "Whatever is easiest for you — e-transfer, credit card or cash. Payment is only due once the work is finished and you're completely happy with it.",
  },
];
