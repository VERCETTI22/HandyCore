import Link from "next/link";
import { Phone, Mail, Clock, MapPin } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { OrderButton } from "@/components/order/order-button";
import { navLinks, services, business } from "@/lib/content";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ink text-white">
      {/* extra room at the bottom on phones, where the booking bar floats */}
      <Container className="pb-28 pt-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          {/* brand */}
          <div>
            <Logo tone="dark" />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/65">
              Professional handyman services for Ottawa homeowners. A local team,
              insured and punctual.
            </p>
            <OrderButton size="md" className="mt-6" />
          </div>

          {/* quick links */}
          <nav aria-label="Quick links">
            <h3 className="spec-label text-white/65">Quick links</h3>
            <ul className="mt-3 flex flex-col gap-1">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-9 items-center text-sm text-white/80 transition-colors hover:text-brand"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* services */}
          <nav aria-label="Services">
            <h3 className="spec-label text-white/65">Services</h3>
            <ul className="mt-3 flex flex-col gap-1">
              {services.map((service) => (
                <li key={service.title}>
                  <Link
                    href="/#services"
                    className="inline-flex min-h-9 items-center text-sm text-white/80 transition-colors hover:text-brand"
                  >
                    {service.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* contact */}
          <div>
            <h3 className="spec-label text-white/65">Contact</h3>
            <ul className="mt-5 flex flex-col gap-4 text-sm">
              <li>
                <a
                  href={business.phoneHref}
                  className="flex items-center gap-3 text-white/80 transition-colors hover:text-brand"
                >
                  <Phone className="h-4 w-4 shrink-0 text-brand" />
                  {business.phoneDisplay}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${business.email}`}
                  className="flex items-center gap-3 text-white/80 transition-colors hover:text-brand"
                >
                  <Mail className="h-4 w-4 shrink-0 text-brand" />
                  {business.email}
                </a>
              </li>
              <li className="flex items-center gap-3 text-white/80">
                <Clock className="h-4 w-4 shrink-0 text-brand" />
                {business.hours}
              </li>
              <li className="flex items-center gap-3 text-white/80">
                <MapPin className="h-4 w-4 shrink-0 text-brand" />
                {business.area}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-center sm:flex-row sm:text-left">
          <p className="text-sm text-white/65">
            © {year} {business.name}. All rights reserved.
          </p>
          <div className="flex items-center gap-5">
            <Link
              href="/privacy"
              className="text-sm text-white/65 transition-colors hover:text-brand"
            >
              Privacy Policy
            </Link>
            <span className="text-sm text-white/65">Ottawa, ON</span>
          </div>
        </div>
      </Container>
    </footer>
  );
}
