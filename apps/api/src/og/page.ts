// The app's index.html with a room's own link preview, for crawlers (Caddy sends only them here):
// they read meta tags and never run the app. People get the plain file from Caddy.

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export type Meta = { title: string; description: string; url: string; image: string; imageAlt: string };

/** Replaces the content of each preview tag that index.html already has; adds nothing else. */
export function withMeta(html: string, m: Meta): string {
  const set = (attr: "property" | "name", key: string, value: string) => (h: string) =>
    h.replace(
      new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`),
      (_, a: string, b: string) => `${a}${esc(value)}${b}`,
    );
  const steps = [
    set("property", "og:title", m.title),
    set("property", "og:description", m.description),
    set("property", "og:url", m.url),
    set("property", "og:image", m.image),
    set("property", "og:image:alt", m.imageAlt),
    set("name", "twitter:image", m.image),
    set("name", "description", m.description),
    (h: string) => h.replace(/<title>[^<]*<\/title>/, `<title>${esc(m.title)}</title>`),
  ];
  return steps.reduce((h, f) => f(h), html);
}
