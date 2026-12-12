import type { SVGProps } from "react";

const paths = {
  search: "M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
  settings: "M3 7h10m5 0h3M3 17h3m5 0h10 M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M10 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  contract: "m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5z m-4 9 3 3 5-6",
  plus: "M12 4v16M4 12h16",
  portfolio: "M3 6h7l2 2h9v12H3z",
  calendar: "M3 5h18v16H3z M7 2v6m10-6v6M3 11h18",
  compare: "M3 4h7v16H3z M14 4h7v16h-7z",
  map: "m2 5 6-3 8 3 6-3v17l-6 3-8-3-6 3z M8 2v17m8-14v17",
  filter: "M3 4h18l-7 8v6l-4 2v-8z",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  list: "M3 5h18M3 12h18M3 19h18",
  paste: "M8 5H4v16h16V5h-4M8 3h8v4H8z M8 12h8m-8 4h6",
  close: "m6 6 12 12M18 6 6 18",
  arrow: "M3 12h17m-6-6 6 6-6 6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2",
  check: "m4 12 5 5L20 6",
  warning: "m12 3 10 18H2z M12 9v5m0 3v.1",
  star: "m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-1z",
  plan: "M2 3h20v18H2z M2 12h7m3 0h3V3m0 13v5m0-9h7M7 3v5H2",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}><path d={paths[name]} /></svg>;
}
