// Admin hub — the back-of-house overview. Live stat tiles surface what needs
// attention (open reports, suspended students) before linking into venue
// management, user moderation, the report queue, and the alumni registry.
// Server procedures enforce moderatorProcedure; the beforeLoad guard here only
// ensures an authenticated session (mirrors the other admin/moderator routes).

import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { Flag, GraduationCap, MapPin, UserMinus, Users } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/admin/")({
  component: AdminHome,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({ to: "/login", throw: true });
    }
    return { session };
  },
});

// Accent tone per tile — borrowed straight from the Barista Blend palette so the
// overview reads like the café, not a generic dashboard. The open-reports tile
// escalates to a destructive tone the moment anything is waiting.
type Tone = "alert" | "gold" | "teal" | "brown";

const TONE_CLASSES: Record<Tone, string> = {
  alert: "text-destructive",
  gold: "text-[var(--gold)]",
  teal: "text-secondary",
  brown: "text-tertiary",
};

function StatTile({
  label,
  value,
  icon: Icon,
  tone,
  muted,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone: Tone;
  muted?: boolean;
}) {
  return (
    <div className="border-border bg-card flex items-center gap-4 rounded-2xl border p-5">
      <span
        className={`bg-muted/60 grid size-11 shrink-0 place-items-center rounded-xl ${
          muted ? "text-muted-foreground" : TONE_CLASSES[tone]
        }`}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="font-heading text-foreground text-2xl leading-none font-extrabold">
          {value}
        </p>
        <p className="text-muted-foreground mt-1 truncate text-sm">{label}</p>
      </div>
    </div>
  );
}

interface AdminCard {
  description: string;
  icon: LucideIcon;
  testId: string;
  title: string;
  to: string;
}

const CARDS: AdminCard[] = [
  {
    to: "/admin/locations",
    title: "Locations",
    description: "Create, edit, and deactivate meetup venues.",
    icon: MapPin,
    testId: "admin-card-locations",
  },
  {
    to: "/admin/users",
    title: "Users",
    description: "Review students and suspend, lift, or remove accounts.",
    icon: Users,
    testId: "admin-card-users",
  },
  {
    to: "/admin/reports",
    title: "Reports",
    description: "Every report filed against a student, open and resolved.",
    icon: Flag,
    testId: "admin-card-reports",
  },
  {
    to: "/admin/alumni",
    title: "Alumni registry",
    description: "Manage non-TU/e emails allowed to register.",
    icon: GraduationCap,
    testId: "admin-card-alumni",
  },
];

function AdminHome() {
  const openFlags = useQuery({
    ...trpc.moderation.listOpenFlags.queryOptions(),
    retry: false,
  });
  const users = useQuery({
    ...trpc.moderation.listUsers.queryOptions(),
    retry: false,
  });
  const alumni = useQuery({
    ...trpc.adminAlumni.findAll.queryOptions(),
    retry: false,
  });
  const venues = useQuery({
    ...trpc.adminVenue.findAll.queryOptions(),
    retry: false,
  });

  const openCount = openFlags.data?.length ?? 0;
  const suspendedCount =
    users.data?.filter((u) => u.studentStatus === "suspended").length ?? 0;
  const alumniCount = alumni.data?.length ?? 0;
  const venueCount = venues.data?.length ?? 0;

  return (
    <div className="mx-auto max-w-4xl p-6 sm:p-8">
      <PageHeader
        description="Keep the community running smoothly — what needs a barista's eye today."
        eyebrow="back of house"
        title="Overview"
      />

      <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={Flag}
          label={openCount === 1 ? "open report" : "open reports"}
          muted={openCount === 0}
          tone="alert"
          value={openCount}
        />
        <StatTile
          icon={UserMinus}
          label="suspended"
          muted={suspendedCount === 0}
          tone="gold"
          value={suspendedCount}
        />
        <StatTile
          icon={GraduationCap}
          label="alumni emails"
          tone="teal"
          value={alumniCount}
        />
        <StatTile
          icon={MapPin}
          label={venueCount === 1 ? "venue" : "venues"}
          tone="brown"
          value={venueCount}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              className="group border-border bg-card hover:border-primary/40 hover:bg-muted/40 focus-visible:ring-ring flex items-start gap-4 rounded-2xl border p-5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
              data-testid={card.testId}
              key={card.to}
              to={card.to}
            >
              <span className="bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground grid size-10 shrink-0 place-items-center rounded-xl transition-colors">
                <Icon className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-heading text-foreground font-bold">
                  {card.title}
                </h2>
                <p className="text-muted-foreground mt-0.5 text-sm">
                  {card.description}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
