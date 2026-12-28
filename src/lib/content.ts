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
  ClipboardList,
  CalendarClock,
  CheckCircle2,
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
  { label: "Home", href: "/#home" },
  { label: "Services & Pricing", href: "/#services" },
  { label: "Projects", href: "/#projects" },
  { label: "FAQ", href: "/#faq" },
  { label: "Contact", href: "/#contact" },
];

/* ---- Hero trust stats --------------------------------------------- */
export const heroStats: { icon: string; value: string; label: string }[] = [
  { icon: "💳", value: "Upfront", label: "Pricing you approve" },
  { icon: "🛡", value: "Insured", label: "For on-site work" },
  { icon: "⚡", value: "Same week", label: "Availability" },
];

/* ---- Services ----------------------------------------------------- */
export type Service = {
  icon: LucideIcon;
  title: string;
  blurb: string;
  index: string;
  /** matches a slug in order-catalog.ts to open the ordering flow */
  slug: string;
};

export const services: Service[] = [
  {
    icon: Hammer,
    title: "Furniture Assembly",
    blurb: "Flat-pack, wardrobes and shelving built solid, square and level.",
    index: "01",
    slug: "furniture-assembly",
  },
  {
    icon: PaintRoller,
    title: "Painting",
    blurb: "Clean lines, even coats and tidy edges — rooms that look new.",
    index: "02",
    slug: "painting",
  },
  {
    icon: DoorClosed,
    title: "Door Repair",
    blurb: "Sticking, sagging or squeaking doors adjusted and made right.",
    index: "03",
    slug: "door-repair",
  },
  {
    icon: Tv,
    title: "TV Mounting",
    blurb: "Securely mounted, cables tucked away, perfectly straight.",
    index: "04",
    slug: "tv-mounting",
  },
  {
    icon: Wrench,
    title: "General Repairs",
    blurb: "The odd jobs and small fixes that never seem to get done.",
    index: "05",
    slug: "general-repairs",
  },
];

/* ---- Projects ------------------------------------------------------ */
/**
 * Finished jobs, shown in this order. To add one, put the photos in
 * public/projects (portrait works best, at least 800px wide, location data
 * removed because the repository is public) and add an entry here.
 */
export type ProjectPhoto = {
  src: string;
  /** CSS object-position: which part stays visible when the photo is cropped */
  position?: string;
};

export type Project = {
  title: string;
  tag: string;
  after: ProjectPhoto;
  /** optional — without it the card shows the finished job only */
  before?: ProjectPhoto;
  /** optional — real customer feedback only, first name and no location */
  review?: { quote: string; name: string };
};

export const projects: Project[] = [
  {
    title: '85" TV wall-mount & cable setup',
    tag: "TV Mounting",
    after: { src: "/projects/1-after.jpg", position: "48% 50%" },
    before: { src: "/projects/1-before.jpg", position: "42% 50%" },
    review: { quote: "Great", name: "Neel" },
  },
  {
    title: "Floating shelves installed",
    tag: "Shelving",
    after: { src: "/projects/3-after.jpg", position: "50% 20%" },
    before: { src: "/projects/3-before.jpg", position: "55% 50%" },
  },
  {
    title: "Two-door cabinet assembled",
    tag: "Furniture Assembly",
    after: { src: "/projects/5-after.jpg", position: "100% 50%" },
    before: { src: "/projects/5-before.jpg", position: "100% 50%" },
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
    title: "Clean Work",
    blurb: "We tidy as we go and leave your home cleaner than we found it.",
  },
  {
    icon: Clock,
    title: "On Time",
    blurb: "Punctual arrivals and real respect for your schedule.",
  },
];

/* ---- How it works ------------------------------------------------- */
export const steps: {
  icon: LucideIcon;
  title: string;
  blurb: string;
}[] = [
  {
    icon: ClipboardList,
    title: "Request a Quote",
    blurb:
      "Send a few details by phone or the quick form. You'll get an honest, no-obligation price the same day.",
  },
  {
    icon: CalendarClock,
    title: "Schedule Service",
    blurb:
      "We pick a time that fits your week — including evenings — and we confirm everything before arriving.",
  },
  {
    icon: CheckCircle2,
    title: "Enjoy the Results",
    blurb:
      "The job gets done right, cleaned up and checked with you, so your home finally feels finished.",
  },
];

/* ---- FAQ ---------------------------------------------------------- */
export const faqs: { q: string; a: string }[] = [
  {
    q: "How much do you charge?",
    a: "Every home and job is a little different, so we quote each one up front with no hidden fees. Small jobs start at $50, and you'll always approve the price before we begin.",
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
