"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HomeMobileNav,
  type HomeNavIconType,
} from "@/components/home-mobile-nav";
import { zhCN, uiCopy } from "@/content/zh-cn";

const navItems: { href: string; label: string; icon: HomeNavIconType }[] = [
  { href: "/", label: zhCN.nav.home, icon: "home" },
  { href: "/portfolio", label: zhCN.nav.portfolio, icon: "home" },
  { href: "/rent-map", label: zhCN.nav.rentMap, icon: "map" },
  { href: "/compare", label: zhCN.nav.compare, icon: "compare" },
  { href: "/viewing-log", label: zhCN.nav.viewingLog, icon: "note" },
  { href: "/contract-review", label: zhCN.nav.contractReview, icon: "shield" },
  { href: "/settings", label: zhCN.nav.settings, icon: "settings" },
];

export function AppNav({ home = false }: { home?: boolean }) {
  const pathname = usePathname();
  const active = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  const current = navItems.find((item) => active(item.href));
  const copy = zhCN.home.referenceHero;
  return (
    <>
      <header className={home ? "hf-nav hf-nav-home" : "hf-nav"}>
        <Link href="/" aria-label={uiCopy.homeLink} className="hf-brand">
          <Image
            src="/images/phase-8a/housefolio-logo-icon-large.png"
            alt=""
            width={44}
            height={40}
            sizes="44px"
          />
          <span
            style={{
              fontFamily:
                '"Segoe Script", "Brush Script MT", "Snell Roundhand", "Apple Chancery", Georgia, serif',
            }}
          >
            HouseFolio
          </span>
        </Link>
        <nav aria-label={copy.mobileNavMenuLabel} className="hf-desktop-nav">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active(item.href) ? "page" : undefined}
              className="hf-nav-link"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="hf-mobile-nav">
          <span className="hf-current-module">{current?.label}</span>
          <HomeMobileNav
            items={navItems}
            menuLabel={copy.mobileNavMenuLabel}
            openLabel={copy.mobileNavOpenLabel}
            closeLabel={copy.mobileNavCloseLabel}
          />
        </div>
      </header>
      <span id="page-content" tabIndex={-1} className="sr-only" />
    </>
  );
}
