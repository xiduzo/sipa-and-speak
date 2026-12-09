import { interestLabel } from "@sip-and-speak/contracts";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/partner/$id")({
  component: RouteComponent,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({ to: "/login", throw: true });
    }
    return { session };
  },
});

function RouteComponent() {
  const { id } = Route.useParams();
  const profileQuery = useQuery(
    trpc.matching.getPartnerProfile.queryOptions({ userId: id })
  );

  if (profileQuery.status === "pending") {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="border-primary h-8 w-8 animate-spin rounded-full border-b-2" />
      </div>
    );
  }

  const profile = profileQuery.data;

  if (!profile) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2">
        <p className="text-foreground text-lg font-semibold">
          Profile no longer available
        </p>
        <p className="text-muted-foreground">
          This candidate may have left the platform.
        </p>
      </div>
    );
  }

  const hasAge = profile.age !== null && profile.age !== undefined;

  return (
    <div className="mx-auto max-w-2xl p-6">
      <div className="mb-6 flex flex-col items-center">
        {profile.image ? (
          <img
            alt={profile.name}
            className="mb-3 h-24 w-24 rounded-full object-cover"
            data-testid="profile-photo"
            height={96}
            src={profile.image}
            width={96}
          />
        ) : (
          <div
            className="bg-muted mb-3 flex h-24 w-24 items-center justify-center rounded-full"
            data-testid="profile-photo-placeholder"
          >
            <span className="text-muted-foreground text-3xl font-semibold">
              {profile.name.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
        <h1
          className="text-foreground text-2xl font-bold"
          data-testid="profile-name"
        >
          {profile.name}
        </h1>
        {hasAge || profile.university ? (
          <p className="text-muted-foreground mt-1">
            {[hasAge ? `${profile.age} years` : null, profile.university]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
      </div>

      {profile.bio ? (
        <div className="mb-4">
          <h2 className="text-foreground mb-1 font-semibold">Introduction</h2>
          <p className="text-muted-foreground">{profile.bio}</p>
        </div>
      ) : null}

      {profile.spokenLanguages.length > 0 && (
        <div className="mb-4">
          <h2 className="text-foreground mb-2 font-semibold">Speaks</h2>
          <div
            className="flex flex-wrap gap-2"
            data-testid="profile-offered-languages"
          >
            {profile.spokenLanguages.map((l) => (
              <span
                className="bg-primary/10 text-primary rounded-full px-3 py-1 text-sm"
                key={l.language}
              >
                {l.language}
                {l.proficiency ? ` · ${l.proficiency}` : ""}
              </span>
            ))}
          </div>
        </div>
      )}

      {profile.learningLanguages.length > 0 && (
        <div className="mb-4">
          <h2 className="text-foreground mb-2 font-semibold">Learning</h2>
          <div
            className="flex flex-wrap gap-2"
            data-testid="profile-targeted-languages"
          >
            {profile.learningLanguages.map((lang) => (
              <span
                className="bg-secondary/10 text-secondary-foreground rounded-full px-3 py-1 text-sm"
                key={lang}
              >
                {lang}
              </span>
            ))}
          </div>
        </div>
      )}

      {profile.interests.length > 0 && (
        <div className="mb-4">
          <h2 className="text-foreground mb-2 font-semibold">Topics</h2>
          <div className="flex flex-wrap gap-2" data-testid="profile-topics">
            {profile.interests.map((topic) => (
              <span
                className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-sm"
                key={topic}
              >
                {interestLabel(topic)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
