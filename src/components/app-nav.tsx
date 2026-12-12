"use client";

import { discreetCopy } from "@/content/zh-cn";
import { toggleDiscreet, useDiscreetMode } from "@/lib/local-store/discreet-mode";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CommandPalette } from "@/components/command-palette";
import { Icon, type IconName } from "@/components/ui/icon";
import { shellCopy as copy, uiCopy, mapPivotCopy } from "@/content/zh-cn";

const routes: { href: string; label: string; icon: IconName }[] = [
  { href: "/portfolio", label: copy.portfolio, icon: "portfolio" },
  { href: "/viewing-log", label: copy.viewing, icon: "calendar" },
  { href: "/compare", label: copy.compare, icon: "compare" },
  { href: "/rent-map", label: copy.map, icon: "map" },
];

export function DiscreetToggle() {
  const active = useDiscreetMode();
  return <button className="hf-discreet" type="button" aria-pressed={active} onClick={toggleDiscreet}>
    {active ? discreetCopy.active : discreetCopy.enable}
  </button>;
}

export function AppNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const current = (href: string) => (path === href || path.startsWith(href + "/")) ? "page" : undefined;
  const dockLink = (route: typeof routes[number]) => <Link key={route.href} href={route.href} aria-current={current(route.href)}><Icon name={route.icon} />{route.label}</Link>;
  return <>
    <header className={"kt-bar" + (path === "/rent-map" ? " kt-map-bar" : "")}><div className="kt-bar-inner">
      {path === "/rent-map" && <Link className="hf-map-back" href="/portfolio">{mapPivotCopy.back}</Link>}
      <Link className="kt-brand" href="/" aria-label={uiCopy.homeLink} aria-current={current("/")}>
        <Image src="/brand/keytag.svg" width={30} height={36} alt="" />HouseFolio
      </Link>
      <nav className="kt-links" aria-label={copy.nav}>{routes.map(route =>
        <Link key={route.href} href={route.href} aria-current={current(route.href)}>{route.label}</Link>
      )}</nav>
      <div className="kt-actions">
        <DiscreetToggle />
        <button type="button" className="kt-search" aria-label={copy.search} aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="search" /><span>{copy.searchHint}</span><kbd>Ctrl K</kbd></button>
        <Link href="/contract-review" className="kt-contract" aria-label={copy.contract} aria-current={current("/contract-review")}><Icon name="contract" /><span className="kt-short">{copy.contractShort}</span><span className="kt-long">{copy.contract}</span></Link>
        <Link href="/settings" aria-label={copy.settings} aria-current={current("/settings")}><Icon name="settings" /></Link>
        <Link href="/portfolio/new" className="kt-add hf-button hf-button-primary"><Icon name="plus" />{copy.add}</Link>
      </div>
    </div></header>
    {path !== "/rent-map" && <nav aria-label={copy.nav} className="kt-dock">
      {routes.slice(0, 2).map(dockLink)}
      <Link className="kt-dock-add" href="/portfolio/new" aria-label={copy.add}><Icon name="plus" /></Link>
      {routes.slice(2).map(dockLink)}
    </nav>}
    {open && <CommandPalette onClose={() => setOpen(false)} />}
  </>;
}
