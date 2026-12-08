import { copy } from "@app/core/copy";
import { shortId } from "@app/core/format";
import { ArrowRight } from "lucide-react";
import { type MotionValue, useMotionValue, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { type ReactNode, type Ref, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Value } from "../../components/ui/Value";
import { useArena } from "../../lib/api";
import { canAnimate } from "../../lib/motion";
import { nowS } from "../../lib/time";
import { useNow } from "../../lib/useNow";
import { PnlChart } from "../follow/PnlChart";

// The landing's one signature moment (notes/landing-motion.md): how a call is scored, drawn as
// the reader scrolls. The market line runs, a call lands at 62% while the price is 54¢, the price
// of that second is locked, the market resolves YES and the call earns the 8 points it sat closer
// to the result; then the real Agent Arena. Scroll drives every frame, so it follows the reader
// and plays back in reverse. Reduced motion, or a tab that cannot animate, gets the same picture
// standing still with every step listed.

const W = 600;
const H = 300;
const X0 = 20;
const X1 = 580;
// The price never goes below 40¢ here, so the scale starts there; the axis says so.
const FLOOR = 40;
const y = (pct: number) => 262 - (pct - FLOOR) * (234 / (100 - FLOOR));

// An example market: price steps once a tick, resolves YES at the end. The call comes at tick 9.
const PRICE = [
  47, 48, 48, 50, 49, 51, 52, 53, 53, 54, 54, 55, 57, 56, 58, 60, 59, 62, 64, 63, 66, 68, 71, 100,
];
const AT = 9;
const CALL = 62;
const step = (X1 - X0) / (PRICE.length - 1);
const xAt = (i: number) => X0 + i * step;
const X_CALL = xAt(AT);
const PRICE_PATH = PRICE.map((v, i) => (i ? `H${xAt(i)}V${y(v)}` : `M${X0},${y(v)}`)).join("");
const PRICE_AT = PRICE[AT] ?? 54;
const CALL_GAP = 100 - CALL;
const PRICE_GAP = 100 - PRICE_AT;
const SCORE = PRICE_GAP - CALL_GAP;

// Progress marks: four equal steps; the scene hands over to the Arena in the last one.
const STEP_AT = [0, 0.25, 0.5, 0.76];
const STILL = 0.74;

export function ScoreStory() {
  const [still, setStill] = useState(() => !canAnimate());
  const ref = useRef<HTMLElement>(null);
  // A tab opened in the background starts still (it gets no frames). When it comes to the front
  // with motion allowed, switch to the scrubbed story, unless the reader has already scrolled to
  // the section: changing its height under them would move the page.
  useEffect(() => {
    if (!still) return;
    const wake = () => {
      const top = ref.current?.getBoundingClientRect().top ?? 0;
      if (canAnimate() && top > window.innerHeight) setStill(false);
    };
    document.addEventListener("visibilitychange", wake);
    return () => document.removeEventListener("visibilitychange", wake);
  }, [still]);
  return still ? <Still ref={ref} /> : <Scrubbed />;
}

function Scrubbed() {
  const target = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(p, "change", (v) => {
    const i = STEP_AT.findLastIndex((s) => v >= s);
    setActive(Math.max(0, i));
  });
  const sceneOpacity = useTransform(p, [0.76, 0.84], [1, 0]);
  const arenaOpacity = useTransform(p, [0.8, 0.88], [0, 1]);
  const arenaEvents = useTransform(p, (v) => (v > 0.84 ? "auto" : "none"));
  return (
    <section ref={target} aria-labelledby="story-title" className="relative" style={{ height: "380vh" }}>
      <div className="sticky top-0 flex h-dvh flex-col justify-center py-6">
        <Title />
        <div className="mt-5 grid items-center gap-8 lg:grid-cols-5 max-lg:mt-3 max-lg:gap-4">
          <div className="relative min-w-0 lg:col-span-3">
            <m.div style={{ opacity: sceneOpacity }}>
              <Scene p={p} />
            </m.div>
            <m.div
              style={{ opacity: arenaOpacity, pointerEvents: arenaEvents }}
              className="absolute inset-0 flex flex-col justify-center"
            >
              <Arena />
            </m.div>
          </div>
          <Steps active={active} />
        </div>
      </div>
    </section>
  );
}

function Still({ ref }: { ref: Ref<HTMLElement> }) {
  const p = useMotionValue(STILL);
  return (
    <section ref={ref} aria-labelledby="story-title" className="py-14">
      <Title still />
      <div className="mt-6 grid gap-8 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-3">
          <Scene p={p} />
          <Arena />
        </div>
        <Steps active={null} />
      </div>
    </section>
  );
}

function Title({ still = false }: { still?: boolean }) {
  return (
    <div>
      <h2 id="story-title" className="text-title font-semibold text-ink">
        {copy.landing.story.title}
      </h2>
      <p className="mt-1 text-small text-mute-text">
        {still ? copy.landing.story.exampleStill : copy.landing.story.example}
      </p>
    </div>
  );
}

function Steps({ active }: { active: number | null }) {
  const steps = copy.landing.steps;
  return (
    <ol className="flex flex-col gap-5 lg:col-span-2 max-lg:gap-0">
      {active !== null ? (
        <li aria-hidden className="font-mono text-meta text-mute-text lg:hidden">
          {copy.landing.story.step(active + 1, steps.length)}
        </li>
      ) : null}
      {steps.map((s, i) => {
        const on = active === null || active === i;
        return (
          <li
            key={s.n}
            aria-current={active === i ? "step" : undefined}
            className={`border-l-2 pl-4 transition-colors duration-150 ${
              active === null ? "border-line" : on ? "border-persimmon" : "border-line max-lg:hidden"
            }`}
          >
            <p className={`font-mono text-small ${on ? "text-persimmon-deep" : "text-mute-text"}`}>{s.n}</p>
            <h3 className={`mt-1 text-name font-semibold ${on ? "text-ink" : "text-ink-soft"}`}>{s.h}</h3>
            <p className={`mt-1 text-small ${on ? "text-ink-soft" : "text-mute-text"}`}>{s.p}</p>
            {i === steps.length - 1 ? (
              <Link
                to="/app/scores"
                className="mt-2 inline-flex items-center gap-1 text-small font-medium text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink"
              >
                {copy.landing.story.arena} <ArrowRight size={14} aria-hidden />
              </Link>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** The example call on its market, everything placed by the progress `p`. */
function Scene({ p }: { p: MotionValue<number> }) {
  const s = copy.landing.story;
  // How far the market line has run, in viewBox x.
  const runX = useTransform(p, [0, 0.2, 0.5, 0.7], [X0 + step * 3, X_CALL, X_CALL, X1]);
  const runW = useTransform(runX, (x) => x - X0 + 2);
  const holdX = useTransform(runX, (x) => Math.max(X_CALL, x));
  const callIn = useTransform(p, [0.14, 0.2], [0, 1]);
  const callScale = useTransform(p, [0.14, 0.2], [0.96, 1]);
  const lockIn = useTransform(p, [0.27, 0.35], [0, 1]);
  const resultIn = useTransform(p, [0.66, 0.71], [0, 1]);
  const scoreIn = useTransform(p, [0.52, 0.58], [0, 1]);
  const score = useTransform(p, [0.55, 0.71], [0, SCORE]);
  const scoreText = useTransform(score, (v) => `+${Math.round(v)} pts`);
  const pct = (x: number, yy: number) => ({ left: `${(x / W) * 100}%`, top: `${(yy / H) * 100}%` });

  return (
    <div aria-hidden className="relative">
      <div
        className="relative overflow-hidden rounded-card border border-line bg-white shadow-card"
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" role="presentation">
          <defs>
            <clipPath id="story-run">
              <m.rect x={X0 - 2} y={0} height={H} width={runW} />
            </clipPath>
            <pattern
              id="story-grid"
              width={step * 2}
              height={39}
              patternUnits="userSpaceOnUse"
              x={X0}
              y={y(100)}
            >
              <path d={`M${step * 2},0H0V39`} className="fill-none stroke-rule" strokeWidth={1} />
            </pattern>
          </defs>
          <rect x={X0} y={y(100)} width={X1 - X0} height={y(FLOOR) - y(100)} fill="url(#story-grid)" />
          <line
            x1={X0}
            x2={X1}
            y1={y(100)}
            y2={y(100)}
            className="stroke-line-strong"
            strokeDasharray="2 4"
          />
          <line x1={X0} x2={X1} y1={y(FLOOR)} y2={y(FLOOR)} className="stroke-line-strong" />
          {[100, 70, FLOOR].map((v) => (
            <text key={v} x={X0 + 4} y={y(v) - 5} className="fill-ink-mute font-mono" fontSize={10}>
              {v}¢
            </text>
          ))}
          <path
            d={PRICE_PATH}
            clipPath="url(#story-run)"
            className="fill-none stroke-market"
            strokeWidth={2}
          />
          {/* The call holds its 62% until the result. */}
          <m.line
            x1={X_CALL}
            x2={holdX}
            y1={y(CALL)}
            y2={y(CALL)}
            style={{ opacity: callIn }}
            className="stroke-ink"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
          {/* Locked: the price at the call's second, joined to the call. */}
          <m.g style={{ opacity: lockIn }}>
            <line
              x1={X_CALL}
              x2={X_CALL}
              y1={y(CALL)}
              y2={y(PRICE_AT)}
              className="stroke-ink-mute"
              strokeDasharray="2 3"
            />
            <rect
              x={X_CALL - 1.5}
              y={y(PRICE_AT) + 4}
              width={3}
              height={10}
              rx={1.5}
              className="fill-market"
            />
          </m.g>
          <m.circle
            cx={X_CALL}
            cy={y(CALL)}
            r={6}
            style={{ opacity: callIn, scale: callScale, transformBox: "fill-box", transformOrigin: "center" }}
            className="fill-ink stroke-white"
            strokeWidth={2}
          />
          <m.circle cx={X1} cy={y(100)} r={4.5} style={{ opacity: resultIn }} className="fill-market" />
        </svg>

        <Chip at={pct(X_CALL, y(CALL))} show={callIn} place="above">
          <span className="text-mute-text">{s.call}</span>{" "}
          <Value kind="call" bps={CALL * 100} className="font-medium" />
        </Chip>
        <Chip at={pct(X_CALL, y(PRICE_AT))} show={lockIn} place="below">
          <Value kind="market" bps={PRICE_AT * 100} /> <span className="text-mute-text">{s.locked}</span>
        </Chip>
        <Chip at={pct(X1, y(100))} show={resultIn} place="left">
          <span className="font-medium text-ink">{s.result}</span>
        </Chip>
      </div>
      <m.div
        style={{ opacity: scoreIn }}
        className="rounded-item border border-line bg-white/90 px-3 py-2 font-mono text-meta tabular-nums shadow-card max-sm:mt-2 sm:absolute sm:right-3 sm:bottom-3"
      >
        <p className="text-mute-text">
          {s.call} <Value kind="call" bps={CALL * 100} /> · {CALL_GAP} {s.fromResult}
        </p>
        <p className="text-mute-text">
          {s.price} <Value kind="market" bps={PRICE_AT * 100} /> · {PRICE_GAP} {s.fromResult}
        </p>
        <p className="mt-1 text-small font-semibold text-yes-text">
          {s.score} <m.span>{scoreText}</m.span>
        </p>
      </m.div>
    </div>
  );
}

function Chip(props: {
  at: { left: string; top: string };
  show: MotionValue<number>;
  place: "above" | "below" | "left";
  children: ReactNode;
}) {
  const shift =
    props.place === "above"
      ? "-translate-x-1/2 -translate-y-full -mt-3"
      : props.place === "below"
        ? "-translate-x-1/2 mt-5"
        : "-translate-x-full -translate-y-1/2 -ml-3";
  return (
    <m.span
      style={{ ...props.at, opacity: props.show }}
      className={`absolute rounded-item border border-line bg-white px-2 py-1 font-mono text-meta whitespace-nowrap shadow-card ${shift}`}
    >
      {props.children}
    </m.span>
  );
}

/** The real Agent Arena lines, no agent picked: the record, not a verdict. */
function Arena() {
  const q = useArena();
  const now = useNow(30_000);
  const books = q.data ?? [];
  if (!books.some((b) => b.curve.length)) return null;
  return (
    <div className="rounded-card border border-line bg-white p-3 shadow-card">
      <PnlChart
        series={books.map((b) => ({ id: b.address, name: b.name ?? shortId(b.address), curve: b.curve }))}
        active={null}
        now={Math.max(now, nowS() - 1)}
        label={copy.landing.story.arenaChart}
        height={150}
      />
    </div>
  );
}
