import { copy } from "@app/core/copy";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import type { Entry } from "../../docs/compile";
import { type Hit, searchDocs } from "./search";

// ⌘K search. The index loads the first time this opens, so the docs page itself stays light.
export function DocsSearch({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const [index, setIndex] = useState<Entry[] | null>(null);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  useEffect(() => {
    ref.current?.showModal();
    void import("virtual:docs-search").then((m) => setIndex(m.index));
  }, []);
  const hits: Hit[] = index ? searchDocs(index, q) : [];
  const go = (h: Hit | undefined) => {
    if (!h) return;
    onClose();
    navigate(`${h.slug ? `/docs/${h.slug}` : "/docs"}${h.id ? `#${h.id}` : ""}`);
  };
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      aria-label={copy.docs.search}
      className="mx-auto mt-[12vh] w-full max-w-140 rounded-card border border-line bg-white p-0 shadow-dock max-sm:mt-4 max-sm:w-[calc(100%-2rem)]"
    >
      <div className="flex items-center gap-2.5 border-b border-line px-4">
        <Search size={17} className="text-mute-text" aria-hidden />
        <input
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setAt((n) => Math.min(n + 1, hits.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setAt((n) => Math.max(n - 1, 0));
            } else if (e.key === "Enter") go(hits[at]);
          }}
          placeholder={copy.docs.search}
          aria-label={copy.docs.search}
          className="h-12 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-mute-text"
        />
        <kbd className="font-mono text-micro text-mute-text">Esc</kbd>
      </div>
      {q.trim() ? (
        hits.length ? (
          <ul className="max-h-[60vh] overflow-y-auto p-1.5">
            {hits.map((h, i) => (
              <li key={`${h.slug}#${h.id}`}>
                <button
                  type="button"
                  onMouseEnter={() => setAt(i)}
                  onClick={() => go(h)}
                  className={`flex w-full flex-col gap-0.5 rounded-item px-3 py-2 text-left ${i === at ? "bg-paper-shade" : ""}`}
                >
                  <span className="text-small font-semibold text-ink">
                    {h.page}
                    {h.id ? <span className="font-normal text-mute-text"> › {h.heading}</span> : null}
                  </span>
                  <span className="line-clamp-2 text-meta text-ink-soft">{h.snippet}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-small text-mute-text">{index ? copy.docs.noResults : "…"}</p>
        )
      ) : null}
    </dialog>
  );
}
