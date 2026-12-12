import type { MetadataRoute } from "next";
import { quickDraftCopy } from "@/content/zh-cn";

export default function manifest(): MetadataRoute.Manifest {
  return { name: quickDraftCopy.appName, short_name: "HouseFolio", start_url: "/portfolio", display: "standalone",
    background_color: "#f6f4ee", theme_color: "#4e5b2a", lang: "zh-CN",
    icons: [{src:"/brand/keytag.svg",sizes:"any",type:"image/svg+xml"}, {src:"/favicon.ico",sizes:"any",type:"image/x-icon"}],
    share_target: {action:"/share-target", method:"GET", params:{title:"title",text:"text",url:"url"}} };
}
