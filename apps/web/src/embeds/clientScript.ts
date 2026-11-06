import { EMBED_RESOURCE_ID_PATTERN } from "./contracts";

/**
 * A dependency-free loader for the supported Web Component form.  The script
 * only reads public resource identifiers; it has no authentication or admin
 * configuration channel.
 */
export const EMBED_CLIENT_SCRIPT = `(() => {
  const idPattern = ${EMBED_RESOURCE_ID_PATTERN};
  const types = new Set(["organization", "space", "cohort"]);
  const script = document.currentScript;
  const scriptUrl = script instanceof HTMLScriptElement ? new URL(script.src, document.baseURI) : null;
  const host = scriptUrl && scriptUrl.protocol === "https:" ? scriptUrl.origin : null;
  if (!host) return;

  const mount = (element) => {
    if (!(element instanceof HTMLElement) || element.shadowRoot) return;
    const resourceType = element.getAttribute("resource-type");
    const resourceId = element.getAttribute("resource-id");
    if (!types.has(resourceType || "") || !resourceId || !idPattern.test(resourceId)) return;
    const plural = resourceType + "s";
    const iframe = document.createElement("iframe");
    iframe.src = host + "/embed/" + plural + "/" + encodeURIComponent(resourceId);
    iframe.title = element.getAttribute("title") || "Buffalo Projects embed";
    iframe.loading = "lazy";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.style.display = "block";
    iframe.style.width = "100%";
    iframe.style.minHeight = "220px";
    iframe.style.border = "0";
    element.attachShadow({ mode: "open" }).append(iframe);
  };

  if (!customElements.get("buffalo-embed")) {
    customElements.define("buffalo-embed", class extends HTMLElement {
      connectedCallback() { mount(this); }
    });
  }
  document.querySelectorAll("buffalo-embed").forEach(mount);
})();`;
