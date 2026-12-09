import { Button } from "@sip-and-speak/ui/components/button";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  ArrowRight,
  Coffee,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";

import { INVITE_HREF, LINK, PublicShell } from "@/components/site-shell";

export const Route = createFileRoute("/")({
  component: HomePage,
});

// The signature: example buddies the hero pairing card cycles through. "You"
// always speak EN and learn what the buddy speaks; the buddy mirrors it — so
// the reciprocity (you learn theirs, they learn yours) is exact for every pair.
const BUDDIES = [
  { name: "Lotte", code: "NL", interest: "cinema" },
  { name: "Mateo", code: "ES", interest: "football" },
  { name: "Yuki", code: "JA", interest: "design" },
  { name: "Amir", code: "AR", interest: "cooking" },
] as const;

const STEPS = [
  {
    n: "01",
    tint: "text-primary/30",
    title: "Tell us your languages",
    body: "Pick what you speak and what you want to practise — anywhere from A1 to C2.",
  },
  {
    n: "02",
    tint: "text-secondary/40",
    title: "Get matched with a local",
    body: "We pair you with someone whose languages mirror yours and who shares an interest.",
  },
  {
    n: "03",
    tint: "text-tertiary/50",
    title: "Meet & sip",
    body: "Meet at a café in Eindhoven, talk half in each language, then keep chatting in the app.",
  },
] as const;

// The real interest taxonomy from the app's enrolment screen.
const INTERESTS = [
  "Art",
  "Tech",
  "Music",
  "Cooking",
  "Sustainability",
  "Film",
  "Cosmology",
  "Photography",
  "Board games",
  "Hiking",
  "Yoga",
  "Literature",
  "Startups",
  "Design",
  "Travel",
  "Gaming",
  "Football",
  "Philosophy",
  "Theatre",
] as const;

function HomePage() {
  return (
    <PublicShell>
      <main>
        <Hero />
        <HowItWorks />
        <Interests />
        <Trust />
        <CtaBand />
      </main>
    </PublicShell>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Warmth — a low, static glow in each brand accent. */}
      <div
        aria-hidden
        className="bg-primary/15 pointer-events-none absolute -top-28 -left-24 size-72 rounded-full blur-3xl"
      />
      <div
        aria-hidden
        className="bg-secondary/15 pointer-events-none absolute top-40 -right-20 size-80 rounded-full blur-3xl"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
        <div>
          <p className="border-border bg-card text-muted-foreground mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-[0.18em] uppercase">
            <MapPin className="text-primary size-3.5" />
            Practise a language in Eindhoven
          </p>
          <h1 className="font-heading text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Find a language buddy
            <br />
            over{" "}
            <span className="font-caveat text-primary text-[1.15em] leading-none font-bold">
              coffee
            </span>
            .
          </h1>
          <p className="text-muted-foreground mt-6 max-w-xl text-lg leading-relaxed">
            Sip &amp; Speak pairs you with a local who speaks the language
            you’re learning — and is learning yours. Meet in person. Message
            after.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button render={<a href={INVITE_HREF} />} size="lg">
              Request an invite
              <ArrowRight />
            </Button>
            <Button render={<a href="#how" />} size="lg" variant="ghost">
              See how it works
            </Button>
          </div>
          <p className="text-muted-foreground mt-5 text-sm">
            Free to join · Meet over a drink, not a screen.
          </p>
        </div>
        <PairingCard />
      </div>
    </section>
  );
}

function PairingCard() {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduce) {
      return;
    }
    const interval = window.setInterval(() => {
      setVisible(false);
      window.setTimeout(() => {
        setIndex((i) => (i + 1) % BUDDIES.length);
        setVisible(true);
      }, 280);
    }, 3600);
    return () => window.clearInterval(interval);
  }, []);

  // `index` cycles modulo BUDDIES.length, so the lookup always hits.
  const buddy = BUDDIES[index] ?? BUDDIES[0];

  return (
    <div className="relative lg:justify-self-end">
      <div className="border-border bg-card shadow-foreground/5 w-full max-w-md rounded-3xl border p-5 shadow-xl sm:p-6">
        <div className="text-muted-foreground mb-4 flex items-center gap-1.5 text-xs font-medium">
          <Coffee className="text-primary size-3.5" />
          Saturday · 15:00 · a café in Eindhoven
        </div>

        <div
          className="space-y-2 transition-opacity duration-300"
          style={{ opacity: visible ? 1 : 0 }}
        >
          <PersonRow
            initial="Y"
            learning={buddy.code}
            name="You"
            speaks="EN"
            tag="you"
            tone="primary"
          />

          <div aria-hidden className="flex justify-center">
            <span className="border-border bg-card text-muted-foreground grid size-9 place-items-center rounded-full border shadow-sm">
              <ArrowLeftRight className="size-4" />
            </span>
          </div>

          <PersonRow
            initial={buddy.name.charAt(0)}
            learning="EN"
            name={buddy.name}
            speaks={buddy.code}
            tag="local"
            tone="secondary"
          />

          <div className="border-gold/30 bg-gold/15 text-muted-foreground !mt-4 flex items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-xs">
            <Sparkles className="text-gold size-3.5" />
            Both into{" "}
            <span className="text-foreground font-semibold">
              {buddy.interest}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PersonRow({
  tone,
  initial,
  name,
  tag,
  speaks,
  learning,
}: {
  tone: "primary" | "secondary";
  initial: string;
  name: string;
  tag: string;
  speaks: string;
  learning: string;
}) {
  const avatar =
    tone === "primary"
      ? "bg-primary/10 text-primary"
      : "bg-secondary/10 text-secondary";
  return (
    <div className="border-border/70 bg-background/60 flex items-center gap-3 rounded-2xl border p-3">
      <span
        className={`font-heading grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ${avatar}`}
      >
        {initial}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{name}</span>
          <span className="bg-muted text-muted-foreground rounded-full px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
            {tag}
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <LangPill code={speaks} label="speaks" />
          <LangPill code={learning} label="learning" tone={tone} />
        </div>
      </div>
    </div>
  );
}

const LANG_PILL_TINT = {
  primary: "bg-primary/15 text-primary",
  secondary: "bg-secondary/15 text-secondary",
} as const;

function LangPill({
  label,
  code,
  tone,
}: {
  label: string;
  code: string;
  tone?: "primary" | "secondary";
}) {
  const codeTint = tone ? LANG_PILL_TINT[tone] : "bg-muted text-foreground";
  return (
    <span className="border-border/70 bg-card text-muted-foreground inline-flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-2 text-xs">
      {label}
      <span
        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${codeTint}`}
      >
        {code}
      </span>
    </span>
  );
}

function SectionHeading({
  eyebrow,
  title,
  lead,
}: {
  eyebrow: string;
  title: string;
  lead?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
        {eyebrow}
      </p>
      <h2 className="font-heading mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
        {title}
      </h2>
      {lead ? (
        <p className="text-muted-foreground mt-4 text-lg">{lead}</p>
      ) : null}
    </div>
  );
}

function HowItWorks() {
  return (
    <section
      className="border-border/60 bg-muted/30 scroll-mt-24 border-t"
      id="how"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <SectionHeading
          eyebrow="How it works"
          title="Three sips to your first conversation"
        />
        <ol className="mt-12 grid gap-10 sm:grid-cols-3">
          {STEPS.map((step) => (
            <li className="relative" key={step.n}>
              <span
                className={`font-heading text-5xl leading-none font-extrabold ${step.tint}`}
              >
                {step.n}
              </span>
              <h3 className="font-heading mt-4 text-xl font-bold">
                {step.title}
              </h3>
              <p className="text-muted-foreground mt-2 leading-relaxed">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// A few chips carry a brand tint so the row has life without noise.
function interestAccent(index: number): string {
  if (index % 7 === 2) {
    return "border-primary/30 bg-primary/10 text-primary";
  }
  if (index % 7 === 5) {
    return "border-secondary/30 bg-secondary/10 text-secondary";
  }
  return "border-border bg-card text-foreground";
}

function Interests() {
  return (
    <section className="border-border/60 border-t">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <SectionHeading
          eyebrow="Common ground"
          lead="We match on more than language — pick the topics you actually want to talk about, and we’ll find someone who’s into them too."
          title="Talk about what you love"
        />
        <ul className="mt-10 flex flex-wrap gap-2.5">
          {INTERESTS.map((interest, i) => {
            const accent = interestAccent(i);
            return (
              <li
                className={`rounded-full border px-4 py-1.5 text-sm font-medium ${accent}`}
                key={interest}
              >
                {interest}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Trust() {
  return (
    <section
      className="border-border/60 bg-muted/30 scroll-mt-24 border-t"
      id="community"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <SectionHeading
          eyebrow="Community"
          title="Built on trust, not tracking"
        />
        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          <article className="border-border bg-card rounded-3xl border p-6">
            <span className="bg-secondary/10 text-secondary grid size-11 place-items-center rounded-2xl">
              <ShieldCheck className="size-5" />
            </span>
            <h3 className="font-heading mt-4 text-xl font-bold">
              Real people, real places
            </h3>
            <p className="text-muted-foreground mt-2 leading-relaxed">
              Everyone uses a real name, meet-ups happen in public venues, and
              we look out for one another. It’s all in our{" "}
              <a className={LINK} href="/community-code">
                Community Code
              </a>
              .
            </p>
          </article>
          <article className="border-border bg-card rounded-3xl border p-6">
            <span className="bg-primary/10 text-primary grid size-11 place-items-center rounded-2xl">
              <Sparkles className="size-5" />
            </span>
            <h3 className="font-heading mt-4 text-xl font-bold">
              Your data, your call
            </h3>
            <p className="text-muted-foreground mt-2 leading-relaxed">
              We ask for the little we need to match you — no ads, no tracking.
              Read the{" "}
              <a className={LINK} href="/privacy">
                Privacy Statement
              </a>{" "}
              or{" "}
              <a className={LINK} href="/delete-account">
                delete your account
              </a>{" "}
              whenever you like.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}

function CtaBand() {
  return (
    <section className="bg-tertiary text-tertiary-foreground">
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 lg:py-20">
        <h2 className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
          Pull up a chair.
        </h2>
        <p className="text-tertiary-foreground/80 mx-auto mt-4 max-w-xl">
          Your first conversation in a new language is one coffee away.
        </p>
        <div className="mt-8 flex justify-center">
          <Button
            className="bg-background text-foreground hover:bg-background/90"
            render={<a href={INVITE_HREF} />}
            size="lg"
          >
            Request an invite
            <ArrowRight />
          </Button>
        </div>
      </div>
    </section>
  );
}

export { HomePage };
