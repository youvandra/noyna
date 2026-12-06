import { docs } from "virtual:docs";
import { product } from "@app/config/constants";
import { copy } from "@app/core/copy";
import { ArrowLeft, ArrowRight, Menu, Search, X } from "lucide-react";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useParams } from "react-router";
import { ButtonLink } from "../../components/ui/Button";
import type { Page } from "../../docs/compile";
import { DocsSearch } from "./DocsSearch";
import { useScrollSpy } from "./useScrollSpy";

// Docs (KONSEP §7): left nav, the page, "On this page" with scroll-spy on the right. Content is
// compiled from docs/*.md at build (vite.config.ts). On phones the nav is a sheet.
const pages = docs.pages;
const order = docs.sections.flatMap((s) => s.items).filter((i) => i.href.startsWith("/docs"));

export function DocsPage() {
  const { slug = "" } = useParams();
  const page = pages.find((p) => p.slug === slug);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const where = useLocation();

  useEffect(() => {
    document.title = `${page?.title ?? copy.docs.notFound} · ${product.name} ${copy.docs.title}`;
  }, [page]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: close the sheet on every navigation
  useEffect(() => setMenu(false), [where.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="sticky top-0 z-20 border-b border-line bg-bar backdrop-blur-(--blur-bar)">
        <div className="mx-auto flex h-14 w-full max-w-340 items-center gap-3 px-6 max-sm:px-4">
          <button
            type="button"
            aria-label={copy.docs.menu}
            aria-expanded={menu}
            onClick={() => setMenu(true)}
            className="-ml-1.5 rounded-item p-1.5 text-ink-soft hover:bg-paper-shade lg:hidden"
          >
            <Menu size={20} aria-hidden />
          </button>
          <Link to="/" className="flex items-center gap-2 text-title font-semibold text-ink">
            <span className="flex size-7 items-center justify-center rounded-item bg-ink pb-0.5 font-serif text-name text-paper italic">
              n
            </span>
            {product.name}
          </Link>
          <span className="text-title text-mute-text">{copy.docs.title}</span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => setSearch(true)}
            className="flex w-56 items-center gap-2 rounded-button border border-line bg-white px-2.5 py-1.5 text-small text-mute-text transition-colors duration-150 hover:border-line-strong max-sm:w-auto"
          >
            <Search size={15} aria-hidden />
            <span className="flex-1 text-left max-sm:sr-only">{copy.docs.searchHint}</span>
            <kbd className="font-mono text-micro max-sm:hidden">⌘K</kbd>
          </button>
          <span className="max-sm:hidden">
            <ButtonLink to="/app" variant="primary">
              {copy.site.openApp}
            </ButtonLink>
          </span>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-340 flex-1 gap-10 px-6 max-sm:px-4">
        <aside className="sticky top-14 h-[calc(100dvh-3.5rem)] w-56 shrink-0 overflow-y-auto py-8 max-lg:hidden">
          <DocsNav />
        </aside>
        {page ? (
          <Article key={page.slug} page={page} />
        ) : (
          <main className="flex-1 py-12">
            <p className="text-body text-mute-text">{copy.docs.notFound}</p>
          </main>
        )}
      </div>

      {menu ? <Sheet onClose={() => setMenu(false)} /> : null}
      {search ? <DocsSearch onClose={() => setSearch(false)} /> : null}
    </div>
  );
}

function DocsNav() {
  return (
    <nav aria-label={copy.docs.title} className="flex flex-col gap-6">
      {docs.sections.map((s) => (
        <div key={s.title}>
          <p className="mb-1.5 px-2 text-label font-semibold text-mute-text">{s.title}</p>
          <ul className="flex flex-col">
            {s.items.map((i) => (
              <li key={i.href}>
                <NavLink
                  to={i.href}
                  end
                  className={({ isActive }) =>
                    `block rounded-item px-2 py-1.5 text-small transition-colors duration-150 ${
                      isActive ? "bg-paper-shade font-medium text-ink" : "text-ink-soft hover:text-ink"
                    }`
                  }
                >
                  {i.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <a
        className="px-2 text-meta text-mute-text underline decoration-line-strong underline-offset-2 hover:text-ink"
        href="https://db-ip.com"
        target="_blank"
        rel="noreferrer"
      >
        {copy.geoCredit}
      </a>
    </nav>
  );
}

function Sheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="m-0 h-dvh max-h-none w-72 max-w-[85vw] overflow-y-auto bg-paper p-5 shadow-dock"
    >
      <div className="mb-4 flex items-center justify-between">
        <span className="text-title font-semibold">{copy.docs.title}</span>
        <button
          type="button"
          aria-label={copy.notes.dismiss}
          onClick={onClose}
          className="rounded-item p-1 text-ink-soft hover:bg-paper-shade"
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      <DocsNav />
    </dialog>
  );
}

function Article({ page }: { page: Page }) {
  const body = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { hash } = useLocation();
  const active = useScrollSpy(page.headings.map((h) => h.id));
  const at = order.findIndex((i) => i.href === (page.slug ? `/docs/${page.slug}` : "/docs"));
  const prev = at > 0 ? order[at - 1] : undefined;
  const next = at >= 0 ? order[at + 1] : undefined;

  // A copy button on every code block.
  useEffect(() => {
    const blocks = body.current?.querySelectorAll<HTMLDivElement>(".doc-code") ?? [];
    for (const b of blocks) {
      if (b.querySelector("button")) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "doc-copy";
      btn.textContent = copy.docs.copy;
      btn.onclick = () => {
        void navigator.clipboard.writeText(b.querySelector("code")?.textContent ?? "").then(() => {
          btn.textContent = copy.docs.copied;
          setTimeout(() => {
            btn.textContent = copy.docs.copy;
          }, 1500);
        });
      };
      b.append(btn);
    }
  }, []);
  // Arriving with #section, or on a new page: scroll there.
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [hash]);

  // Links inside the compiled HTML: client-side for /docs and the site, new tab for the rest.
  const onClick = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    const href = a?.getAttribute("href");
    if (!a || !href || a.target || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (href.startsWith("/")) {
      e.preventDefault();
      navigate(href);
    } else if (href.startsWith("#")) {
      e.preventDefault();
      navigate({ hash: href }, { replace: true });
      document.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <>
      <main className="min-w-0 flex-1 py-10 max-sm:py-7">
        <article className="max-w-180">
          <h1 className="text-display font-medium">{page.title}</h1>
          <p className="mt-3 font-serif text-lead text-ink-soft italic">{page.tldr}</p>
          {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: delegates clicks on links, which keep their own keyboard behaviour */}
          <div
            ref={body}
            onClick={onClick}
            className="doc mt-8"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: our own markdown, compiled at build
            dangerouslySetInnerHTML={{ __html: page.html }}
          />
          <nav className="mt-14 grid grid-cols-2 gap-3 border-t border-rule pt-6">
            {prev ? <Pager to={prev.href} title={prev.title} dir="prev" /> : <span />}
            {next ? <Pager to={next.href} title={next.title} dir="next" /> : null}
          </nav>
        </article>
      </main>
      {page.headings.length ? (
        <aside className="sticky top-14 h-[calc(100dvh-3.5rem)] w-48 shrink-0 overflow-y-auto py-10 max-xl:hidden">
          <p className="mb-2 text-label font-semibold text-mute-text">{copy.docs.onThisPage}</p>
          <ul className="flex flex-col gap-0.5 border-l border-rule">
            {page.headings.map((h) => (
              <li key={h.id}>
                <a
                  href={`#${h.id}`}
                  onClick={onClick}
                  className={`-ml-px block border-l py-1 text-small transition-colors duration-150 ${
                    h.depth === 3 ? "pl-6" : "pl-3"
                  } ${active === h.id ? "border-ink text-ink" : "border-transparent text-mute-text hover:text-ink"}`}
                >
                  {h.text}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
    </>
  );
}

function Pager(props: { to: string; title: string; dir: "prev" | "next" }) {
  const next = props.dir === "next";
  return (
    <Link
      to={props.to}
      className={`flex flex-col gap-0.5 rounded-card border border-line bg-white px-4 py-3 transition-colors duration-150 hover:border-line-strong ${
        next ? "col-start-2 items-end text-right" : ""
      }`}
    >
      <span className="flex items-center gap-1 text-meta text-mute-text">
        {next ? null : <ArrowLeft size={13} aria-hidden />}
        {next ? copy.docs.next : copy.docs.prev}
        {next ? <ArrowRight size={13} aria-hidden /> : null}
      </span>
      <span className="text-name font-semibold text-ink">{props.title}</span>
    </Link>
  );
}
