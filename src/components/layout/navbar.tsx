"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Mail, Menu, X, Phone, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { useContactModal } from "@/components/ui/contact-modal";
import { navLinks, business } from "@/lib/content";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [scrolled, setScrolled] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const { openContactModal } = useContactModal();

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // lock body scroll while the mobile menu is open
  React.useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled
          ? "border-b border-line bg-paper/70 backdrop-blur-xl backdrop-saturate-150"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <Container className="flex h-[70px] items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        {/* left — logo */}
        <Link
          href="/#home"
          className="justify-self-start rounded-lg py-1"
          aria-label="HandyCore home"
          onClick={() => setOpen(false)}
        >
          <Logo priority />
        </Link>

        {/* center — nav */}
        <nav className="hidden justify-self-center lg:flex">
          <ul className="flex items-center gap-1">
            {navLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="relative rounded-full px-3.5 py-2 text-sm font-medium text-muted transition-colors hover:text-ink"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* right — call, email, CTA + mobile toggle */}
        <div className="flex items-center justify-self-end sm:gap-2">
          <IconLink
            href={business.phoneHref}
            label={`Call ${business.phoneDisplay}`}
            icon={Phone}
          />
          {/* the narrowest phones have no room for it; the menu has it too */}
          <IconLink
            href={`mailto:${business.email}`}
            label={`Email ${business.email}`}
            icon={Mail}
            className="max-[359px]:hidden"
          />
          <Button
            size="md"
            className="hidden sm:inline-flex"
            onClick={openContactModal}
          >
            Get Free Quote
          </Button>
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </Container>

      {/* mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-line bg-paper/95 backdrop-blur-xl lg:hidden"
          >
            <Container className="py-5">
              <ul className="flex flex-col">
                {navLinks.map((link, i) => (
                  <motion.li
                    key={link.href}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + i * 0.04 }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="block rounded-xl px-3 py-3 text-base font-semibold text-ink transition-colors hover:bg-surface"
                    >
                      {link.label}
                    </Link>
                  </motion.li>
                ))}
              </ul>
              <div className="mt-4 flex flex-col gap-3 border-t border-line pt-5">
                <Button
                  size="lg"
                  onClick={() => {
                    setOpen(false);
                    openContactModal();
                  }}
                >
                  Get Free Quote
                </Button>
                <Button href={business.phoneHref} variant="outline" size="lg">
                  <Phone className="h-4 w-4" />
                  {business.phoneDisplay}
                </Button>
                <Button href={`mailto:${business.email}`} variant="outline" size="lg">
                  <Mail className="h-4 w-4" />
                  {business.email}
                </Button>
              </div>
            </Container>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function IconLink({
  href,
  label,
  icon: Icon,
  className,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  className?: string;
}) {
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-brand-tint hover:text-brand-700 sm:ring-1 sm:ring-inset sm:ring-line-strong sm:hover:ring-brand",
        className,
      )}
    >
      <Icon className="h-5 w-5" strokeWidth={1.8} />
    </a>
  );
}
