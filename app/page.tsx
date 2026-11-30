import Link from "next/link";
import { BrandFull } from "@/components/ui/Brand";
import { LandingNav } from "@/components/landing/LandingNav";
import { InspectorStamp, Kicker, Tag } from "@/components/ui/Primitives";
import { HeroTaskCard } from "@/components/landing/HeroTaskCard";
import { HangarField } from "@/components/motion/HangarField";
import { MotionRoot, RiseWords } from "@/components/motion/MotionRoot";
import { SiteFooter } from "@/components/SiteFooter";

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const GAPS = [
  {
    n: "A",
    title: "Signed off is not installed",
    body: "A checklist records that someone said the work was done. Only looking confirms the hardware. When the record says complete and the camera sees an empty hole, Torqra raises a record mismatch and the release locks.",
  },
  {
    n: "B",
    title: "The bay has no signal",
    body: "Inside a fuselage, an avionics bay or an engine test cell, the connection drops. A check that needs the cloud fails exactly where the work happens, so the camera check runs on the device.",
  },
  {
    n: "C",
    title: "Every frame is sensitive",
    body: "Badge numbers, tail numbers and export-controlled serials sit next to the hardware. They are redacted on the device before any model reads text, and an ITAR lock keeps every step local.",
  },
];

const STEPS: Array<{ step: string; action: string; where: string; tone: "ok" | "warn" | "void"; body: string }> = [
  {
    step: "0",
    action: "Redact",
    where: "On device",
    tone: "void",
    body: "Badge numbers, SSNs, tail numbers, ITAR serials and keys are stripped from the mechanic's note before any model sees it. Deterministic, no model.",
  },
  {
    step: "1",
    action: "Look",
    where: "On device",
    tone: "ok",
    body: "Gemini Nano judges each fastener from the image alone: bolt, cotter pin, crack, confidence. The prompt carries no record data, so it cannot just agree with the paperwork.",
  },
  {
    step: "2",
    action: "Decide",
    where: "Rules",
    tone: "void",
    body: "Camera findings meet the checklist and the torque log; the worse answer always wins. Torque comes from the wrench log, because a camera cannot see it. No visual proof, no release.",
  },
  {
    step: "3",
    action: "Escalate",
    where: "Cloud, on doubt",
    tone: "warn",
    body: "Only a defect or an unsure answer wakes the cloud: a second look at the same frame, the directive grounded with Google Search, and tool calls that lock the interlock and draw repair overlays.",
  },
];

const MODES = [
  { mode: "PREFER_ON_DEVICE", use: "Every frame", why: "The default. Free, private, works offline; falls back to the cloud only when the device has no model." },
  { mode: "ONLY_ON_DEVICE", use: "ITAR lock · offline", why: "Nothing leaves the device. Set by Remote Config, by losing the network, or by having no cloud project." },
  { mode: "PREFER_IN_CLOUD", use: "Airworthiness cortex", why: "Tool calling and reasoning in the cloud; the SDK falls back to the on-device model if the bay loses signal mid-inspection." },
  { mode: "ONLY_IN_CLOUD", use: "Second opinion · Search", why: "When the device is unsure, the larger model re-reads the same frame. Search grounding exists only in the cloud." },
];

const RULES = [
  ["Models observe. Rules decide.", "The release decision is tested code, never a model output."],
  ["No visual proof, no release.", "No model, or low confidence: the interlock stays locked."],
  ["A model can lock, never unlock.", "Unlock tool calls are refused while any rule finds a defect."],
  ["Two people release, not one.", "An independent second inspector signs; the same person cannot sign twice."],
  ["Nothing is edited after the fact.", "Each record carries the SHA-256 of its frame and of the record before it."],
];

const FLOOR = [
  ["Auto-locate", "One cloud detection call finds the real bolts and moves the guides onto them; every frame after that is checked on device."],
  ["Hangar board", "Every assembly, every device, live. A phone scans in the bay and the lead's screen turns red within a second, with an alert."],
  ["Inspection report", "A printable record: the frame the model saw, the defect frame beside the release frame, both signatures, the chain check."],
  ["Hybrid proof", "Median on-device vs cloud latency, cloud calls avoided, frames that never left the device. Measured, never estimated."],
  ["Hands-free", "Say “scan” with gloves on and hear the result. On-device speech where the browser offers it; never cloud audio under ITAR."],
  ["Printable test panel", "A true-scale drilling template: build a real panel in fifteen minutes and watch a missing bolt get caught."],
];

const PLATFORMS = [
  ["Web workbench", "Simulated assemblies or your webcam on real hardware. Gemini Nano in Chrome, Gemini in the cloud.", "/workbench"],
  ["Chrome extension", "Select text on a directive page and get the hardware checklist. Same Firebase AI Logic hybrid call: Nano first, cloud fallback, or on-device only for ITAR text.", null],
  ["Android", "CameraX and Firebase AI Logic hybrid inference with Gemini Nano through AICore.", null],
  ["iOS & iPadOS", "Apple's on-device model explains findings offline; vision runs on cloud Gemini, since the on-device model cannot read images.", null],
] as const;

const STACK = [
  ["AI Logic", "Hybrid inference: Nano on device, Gemini in the cloud, one API."],
  ["Remote Config", "Torque spec, escalation threshold, ITAR lock, model."],
  ["Firestore", "Offline-first, append-only, hash-chained ledger."],
  ["App Check", "Only the genuine app reaches the cloud model."],
  ["Authentication", "Anonymous to inspect; Google to sign a release."],
];

/* ------------------------------------------------------------------ */

/** Section headline: words rise out of their masks when the section arrives. */
function H2({ text, accent }: { text: string; accent: string }) {
  return (
    <h2 data-reveal="words" className="display mt-4 max-w-3xl text-[40px] leading-[1.05] sm:text-[52px]">
      <RiseWords text={text} accent={accent} />
    </h2>
  );
}

function SectionHead({ n, label, text, accent }: { n: string; label: string; text: string; accent: string }) {
  return (
    <>
      <div data-reveal>
        <Kicker n={n} line>
          {label}
        </Kicker>
      </div>
      <H2 text={text} accent={accent} />
    </>
  );
}

const I = (i: number) => ({ ["--i" as string]: i });

export default function LandingPage() {
  return (
    <div className="relative min-h-screen">
      <HangarField />
      <MotionRoot />

      <div className="relative z-10">
        <LandingNav />

        {/* HERO */}
        <section className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-14 px-5 pb-16 pt-6 lg:grid-cols-[1.08fr_1fr] lg:pt-8">
          <div className="min-w-0">
            <div className="fade-up" style={{ ["--d" as string]: "0.05s" }}>
              <Kicker>Visual fastener verification · Firebase AI Logic hybrid</Kicker>
            </div>
            <h1 className="hero-words display mt-6 text-[52px] leading-[0.98] sm:text-[72px] xl:text-[84px]">
              <RiseWords text="The checklist says it's done. Torqra" accent="checks." accentClass="accent-word stamp-word text-[1.08em]" />
            </h1>
            <p className="fade-up mt-7 max-w-[34rem] text-[17px] leading-relaxed text-dim" style={{ ["--d" as string]: "0.7s" }}>
              A camera confirms that every bolt and cotter pin on a flight-critical assembly is physically there before
              anyone signs the release. It runs on the device first, in bays with no signal, and calls the cloud only
              when something needs a second look.
            </p>
            <div className="fade-up mt-9 flex flex-wrap items-center gap-3" style={{ ["--d" as string]: "0.85s" }}>
              <Link href="/workbench" className="btn-primary">
                Open the workbench
              </Link>
              <Link href="/panel-template" className="btn">
                Build a test panel
              </Link>
              <a href="#procedure" className="ul px-2 py-3 text-sm text-dim hover:text-fg">
                How it works
              </a>
            </div>
            <dl className="fade-up mt-12 grid max-w-[30rem] grid-cols-2 border-l border-t border-rule bg-page/40" style={{ ["--d" as string]: "1s" }}>
              {[
                ["On device", "checks every frame first"],
                ["Cloud", "only on a defect or doubt"],
                ["Rules", "decide the release"],
                ["Two inspectors", "sign it, never one"],
              ].map(([k, v]) => (
                <div key={k} className="lift border-b border-r border-rule px-3 py-3">
                  <dt className="text-[15px] font-medium text-fg">{k}</dt>
                  <dd className="font-mono text-[10.5px] leading-snug text-faint">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="fade-up min-w-0 pb-6 lg:pl-4" style={{ ["--d" as string]: "0.3s" }}>
            <HeroTaskCard />
          </div>
        </section>

        {/* DOCKET */}
        <section className="mx-auto max-w-[1400px] px-5 pb-24">
          <div data-reveal className="frame bg-page/70 px-6 py-6 backdrop-blur-[2px] sm:px-8">
            <div className="fig-cap">
              <span>
                <b>Fig. 0</b> · The docket
              </span>
              <span>NTSB investigation DCA24MA063</span>
            </div>
            <div className="mt-5 grid gap-6 md:grid-cols-[200px_1fr_1fr]">
              <div>
                <div className="font-stencil text-[44px] font-extrabold leading-none text-fg">05.01.24</div>
                <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-faint">Boeing 737-9 · ~16,000 ft</div>
              </div>
              <p className="text-[17px] leading-relaxed text-fg">
                A door plug separated from the aircraft in climb. Investigators found that the four bolts meant to hold it
                in place were missing.
              </p>
              <p className="text-[15px] leading-relaxed text-dim">
                Torqra is built for that gap: between what the record says and what is physically installed. It does not
                replace the inspector. It refuses to let paperwork stand in for looking.
              </p>
            </div>
          </div>
        </section>

        {/* THE GAP */}
        <section className="mx-auto max-w-[1400px] px-5 pb-28">
          <SectionHead n="01" label="The gap" text="Signed off is not" accent="installed." />
          <div className="mt-12 grid border-l border-t border-rule md:grid-cols-3">
            {GAPS.map((g, i) => (
              <article key={g.n} data-reveal style={I(i)} className="lift border-b border-r border-rule bg-panel/70 p-7">
                <div className="font-mono text-[11px] text-chromate">{g.n}</div>
                <h3 className="mt-6 text-[22px] font-normal leading-snug text-fg">{g.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-dim">{g.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* PROCEDURE */}
        <section id="procedure" className="border-y border-rule bg-panel/60 backdrop-blur-[1px]">
          <div className="mx-auto max-w-[1400px] px-5 py-28">
            <SectionHead n="02" label="Procedure" text="Look on the device. Decide by rules. Escalate on" accent="doubt." />
            <div data-reveal="frame" className="relative mt-12 border border-rule bg-page/60">
              {/* the torque stripe drawing down the step column */}
              <span aria-hidden className="proc-line absolute bottom-0 left-[9px] top-[37px] hidden w-[2px] bg-chromate/70 md:block" />
              <div className="hidden grid-cols-[80px_160px_170px_1fr] border-b border-rule bg-page/60 font-mono text-[10.5px] uppercase tracking-[0.16em] text-faint md:grid">
                <div className="px-5 py-2.5">Step</div>
                <div className="px-5 py-2.5">Action</div>
                <div className="px-5 py-2.5">Where</div>
                <div className="px-5 py-2.5">What happens</div>
              </div>
              {STEPS.map((s, i) => (
                <div
                  key={s.step}
                  data-reveal
                  style={I(i)}
                  className="lift relative grid border-b border-rule last:border-b-0 md:grid-cols-[80px_160px_170px_1fr]"
                >
                  <div className="step-num relative px-5 pt-5 font-stencil text-[34px] font-extrabold leading-none text-faint md:py-6">
                    <span className="relative bg-page/0">{s.step}</span>
                  </div>
                  <div className="px-5 pt-2 text-[22px] font-normal text-fg md:py-6">{s.action}</div>
                  <div className="px-5 pt-3 md:py-6">
                    <Tag tone={s.tone}>{s.where}</Tag>
                  </div>
                  <p className="px-5 pb-6 pt-3 text-[15px] leading-relaxed text-dim md:py-6">{s.body}</p>
                </div>
              ))}
            </div>
            <p data-reveal className="mt-5 max-w-3xl font-mono text-[11.5px] leading-relaxed text-faint">
              Changing a torque log entry or the Remote Config torque spec re-applies the rules instantly to the last
              findings. The image did not change, so there is no new model call.
            </p>
          </div>
        </section>

        {/* ROUTING */}
        <section id="routing" className="mx-auto max-w-[1400px] px-5 py-28">
          <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <SectionHead n="03" label="Routing" text="Four inference modes, each with a" accent="job." />
              <p data-reveal className="mt-6 max-w-md text-[16px] leading-relaxed text-dim">
                The device does the constant, cheap, private work. The cloud does the rare, hard work. Every scan shows
                where the answer actually ran, as the SDK reported it, with a measured latency.
              </p>
            </div>
            <div className="border border-rule bg-page/60">
              {MODES.map((m, i) => (
                <div
                  key={m.mode}
                  data-reveal
                  style={I(i)}
                  className="lift grid gap-1 border-b border-rule px-6 py-5 last:border-b-0 sm:grid-cols-[210px_1fr] sm:gap-6"
                >
                  <code className="pt-0.5 font-mono text-[12.5px] text-chromate">{m.mode}</code>
                  <div>
                    <div className="text-[17px] text-fg">{m.use}</div>
                    <p className="mt-1 text-[14.5px] leading-relaxed text-dim">{m.why}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* RELEASE */}
        <section id="release" className="border-y border-rule bg-panel/60 backdrop-blur-[1px]">
          <div className="mx-auto grid max-w-[1400px] gap-14 px-5 py-28 lg:grid-cols-[1fr_1fr]">
            <div>
              <SectionHead n="04" label="Release" text="A second pair of eyes, not the" accent="signature." />
              <ol className="mt-10 border-t border-rule">
                {RULES.map(([t, b], i) => (
                  <li key={t} data-reveal style={I(i)} className="grid grid-cols-[44px_1fr] gap-3 border-b border-rule py-4">
                    <span className="font-mono text-[12px] text-chromate">R{i + 1}</span>
                    <div>
                      <div className="text-[17px] text-fg">{t}</div>
                      <div className="text-[14.5px] text-dim">{b}</div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            {/* the release block, as on a card: the stamps press in when it arrives */}
            <div className="self-center" data-reveal>
              <div className="task-card on-card shadow-[0_30px_80px_-30px_rgba(0,0,0,0.85)]">
                <div className="border-b border-card-rule px-4 py-2.5">
                  <div className="cell-k">Return to service · door plug</div>
                  <div className="text-[13px]">All fasteners visually verified · rules pass · 2 signatures required</div>
                </div>
                <div className="grid grid-cols-2">
                  {[
                    { role: "Inspector", name: "A. Rivera", ini: "AR", label: "INSP" },
                    { role: "Independent inspector", name: "S. Okafor", ini: "SO", label: "RII" },
                  ].map((s, i) => (
                    <div key={s.role} className={`px-4 py-5 ${i === 0 ? "border-r border-card-rule" : ""}`}>
                      <div className="cell-k">{s.role}</div>
                      <div className="mt-1 text-[14px] font-medium">{s.name}</div>
                      <div className="stamp-in mt-4 inline-block" style={{ ["--pd" as string]: i * 450 }}>
                        <InspectorStamp label={s.label} initials={s.ini} date="26 NOV 26" className={i === 1 ? "rotate-[6deg]" : ""} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-card-rule px-4 py-3">
                  <span className="font-mono text-[10.5px] text-card-dim">chain verified · frame sha-256 9f2c…e41a</span>
                  <span className="stamp-in inline-block" style={{ ["--pd" as string]: 1000 }}>
                    <Tag tone="ok">Released</Tag>
                  </span>
                </div>
              </div>
              <p className="mt-4 font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">Fig. 2 · release block · illustration</p>
            </div>
          </div>
        </section>

        {/* ON THE FLOOR */}
        <section className="mx-auto max-w-[1400px] px-5 py-28">
          <SectionHead n="05" label="On the floor" text="Built for gloves, paperwork and" accent="signatures." />
          <div className="mt-12 grid border-l border-t border-rule sm:grid-cols-2 lg:grid-cols-3">
            {FLOOR.map(([t, b], i) => (
              <article key={t} data-reveal style={I(i % 3)} className="lift border-b border-r border-rule bg-page/50 p-7">
                <div className="font-mono text-[11px] text-faint">{String(i + 1).padStart(2, "0")}</div>
                <h3 className="mt-5 text-[20px] font-normal text-fg">{t}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-dim">{b}</p>
              </article>
            ))}
          </div>
        </section>

        {/* PLATFORMS */}
        <section id="platforms" className="border-t border-rule bg-panel/40">
          <div className="mx-auto max-w-[1400px] px-5 py-28">
            <SectionHead n="06" label="Platforms" text="One inspection, wherever the mechanic" accent="stands." />
            <div className="mt-12 grid border-l border-t border-rule md:grid-cols-2 lg:grid-cols-4">
              {PLATFORMS.map(([t, b, href], i) => (
                <article key={t} data-reveal style={I(i)} className="lift flex flex-col border-b border-r border-rule bg-page/50 p-7">
                  <h3 className="text-[20px] font-normal text-fg">{t}</h3>
                  <p className="mt-2 flex-1 text-[14.5px] leading-relaxed text-dim">{b}</p>
                  {href && (
                    <Link href={href} className="ul mt-5 self-start font-mono text-[11px] uppercase tracking-[0.16em] text-chromate">
                      Open
                    </Link>
                  )}
                </article>
              ))}
            </div>
            <div className="mt-10 grid border border-rule bg-page/50 sm:grid-cols-5">
              {STACK.map(([t, b], i) => (
                <div
                  key={t}
                  data-reveal
                  style={I(i)}
                  className="lift border-b border-rule p-5 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0"
                >
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-chromate">Firebase</div>
                  <div className="mt-1 text-[16px] text-fg">{t}</div>
                  <div className="mt-1 text-[13px] leading-snug text-dim">{b}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-rule bg-panel/60">
          <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-10 px-5 py-24 md:flex-row md:items-end">
            <h2 data-reveal="words" className="display text-[48px] leading-[1] sm:text-[64px]">
              <RiseWords text="Pull a bolt." />
              <br />
              <RiseWords text="Watch it" accent="lock." start={3} />
            </h2>
            <div data-reveal className="flex flex-col items-start gap-3">
              <Link href="/workbench" className="btn-primary">
                Open the workbench
              </Link>
              <Link href="/panel-template" className="ul font-mono text-[11px] uppercase tracking-[0.16em] text-dim hover:text-fg">
                Or build a real test panel
              </Link>
            </div>
          </div>
        </section>

        <SiteFooter />
      </div>
    </div>
  );
}
