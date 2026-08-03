import { extractPageData } from "./lib/extractor";

const w = window as any;
if (!w.__qcInjected) {
  w.__qcInjected = true;
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "EXTRACT") {
      try {
        sendResponse(extractPageData(msg));
      } catch {
        sendResponse({
          type: "page", title: document.title, url: location.href,
          selectedText: "", content: "", markdown: "", imageUrl: "", options: {}
        });
      }
    }
    return false;
  });
}
export {};
