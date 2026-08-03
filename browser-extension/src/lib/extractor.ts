import TurndownService from "turndown";
import { CapturePayload } from "../../../shared/src/types";

export interface ExtractMsg {
  menuId?: string;
  linkUrl?: string;
  srcUrl?: string;
  linkText?: string;
  selectionText?: string;
}

export function extractPageData(msg: ExtractMsg): CapturePayload {
  const menuId = msg?.menuId || "save-page";
  const selection = msg?.selectionText || window.getSelection()?.toString() || "";
  const title = document.title || location.hostname;
  const url = location.href;

  const main =
    document.querySelector("main") ||
    document.querySelector("article") ||
    document.body;

  let markdown = "";
  try {
    const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
    const clone = main.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("script,style,noscript,nav,footer,header,aside,iframe,svg,form").forEach(el => el.remove());
    markdown = td.turndown(clone.innerHTML).slice(0, 100000);
  } catch { markdown = ""; }

  const payload: CapturePayload = {
    type: "page",
    title,
    url,
    selectedText: selection,
    content: (main?.textContent || "").replace(/[ \t]+\n/g, "\n").trim().slice(0, 100000),
    markdown,
    imageUrl: "",
    options: {
      includeUrl: true,
      includeTitle: true,
      includeContent: false,
      includeSelection: !!selection,
      includeMarkdown: true,
      includeImages: false
    }
  };

  if (menuId === "save-selection") {
    payload.type = "selection";
    payload.options.includeMarkdown = false;
    payload.options.includeSelection = true;
  }
  if (menuId === "save-link") {
    payload.type = "link";
    payload.url = msg?.linkUrl || url;
    payload.title = msg?.linkText || title;
    payload.options.includeMarkdown = false;
  }
  if (menuId === "save-image") {
    payload.type = "image";
    payload.imageUrl = msg?.srcUrl || "";
    payload.options.includeMarkdown = false;
  }
  return payload;
}

export function clipElement(el: HTMLElement): { markdown: string; title: string } {
  let markdown = "";
  try {
    const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
    markdown = td.turndown(el.innerHTML || el.outerHTML).slice(0, 100000);
  } catch { markdown = el.innerText || ""; }
  const h = el.querySelector("h1,h2,h3") || (el.matches("h1,h2,h3") ? el : null);
  const title = (h?.textContent || el.textContent || "").trim().split("\n")[0].slice(0, 80) || document.title;
  return { markdown, title };
}
