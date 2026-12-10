import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";

import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/suggestions")({
  component: RouteComponent,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({ to: "/login", throw: true });
    }
    return { session };
  },
});

function CandidateCard({
  userId,
  name,
  image,
  spokenLanguages,
  learningLanguages,
  interests,
}: {
  userId: string;
  name: string;
  image: string | null;
  spokenLanguages: { language: string; proficiency: string | null }[];
  learningLanguages: string[];
  interests: string[];
}) {
  return (
    <Link
      className="bg-card border-border block cursor-pointer rounded-2xl border p-4 no-underline transition-opacity hover:opacity-80"
      data-testid="candidate-card"
      params={{ id: userId }}
      to="/partner/$id"
    >
      <div className="mb-3 flex items-center gap-3">
        {image ? (
          <img
            alt={name}
            className="h-14 w-14 rounded-full object-cover"
            data-testid="candidate-photo"
            height={56}
            src={image}
            width={56}
          />
        ) : (
          <div
            className="bg-muted flex h-14 w-14 items-center justify-center rounded-full"
            data-testid="candidate-photo-placeholder"
          >
            <span className="text-muted-foreground text-xl font-semibold">
              {name.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
        <span
          className="text-foreground flex-1 text-lg font-semibold"
          data-testid="candidate-name"
        >
          {name}
        </span>
      </div>

      {spokenLanguages.length > 0 && (
        <div className="mb-2">
          <p className="text-muted-foreground mb-1 text-xs font-medium uppercase">
            Speaks
          </p>
          <div
            className="flex flex-wrap gap-1"
            data-testid="candidate-offered-languages"
          >
            {spokenLanguages.map((l) => (
              <span
                className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs"
                key={l.language}
              >
                {l.language}
              </span>
            ))}
          </div>
        </div>
      )}

      {learningLanguages.length > 0 && (
        <div className="mb-2">
          <p className="text-muted-foreground mb-1 text-xs font-medium uppercase">
            Learning
          </p>
          <div
            className="flex flex-wrap gap-1"
            data-testid="candidate-targeted-languages"
          >
            {learningLanguages.map((lang) => (
              <span
                className="bg-secondary/10 text-secondary-foreground rounded-full px-2 py-0.5 text-xs"
                key={lang}
              >
                {lang}
              </span>
            ))}
          </div>
        </div>
      )}

      {interests.length > 0 && (
        <div>
          <p className="text-muted-foreground mb-1 text-xs font-medium uppercase">
            Topics
          </p>
          <div
            className="flex flex-wrap gap-1"
            data-testid="candidate-conversation-topics"
          >
            {interests.map((topic) => (
              <span
                className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs"
                key={topic}
              >
                {topic}
              </span>
            ))}
          </div>
        </div>
      )}
    </Link>
  );
}

const APP_SHARE_URL = "https://sip-and-speak.app";
const APP_SHARE_MESSAGE =
  "I'm using Sip&Speak to find a language exchange partner at TU/e — you should join too! " +
  APP_SHARE_URL;

async function handleWebShare() {
  try {
    if (navigator.share) {
      await navigator.share({
        title: "Sip&Speak",
        text: APP_SHARE_MESSAGE,
        url: APP_SHARE_URL,
      });
    } else {
      await navigator.clipboard.writeText(APP_SHARE_URL);
      // Toast not available here without additional setup — inline alert as fallback
      // biome-ignore lint/suspicious/noAlert: deliberate blocking confirmation for the clipboard fallback; swapping to a toast is a UX change outside this lint-only pass
      alert("App link copied to clipboard!");
    }
  } catch (err) {
    // User dismissing the share sheet rejects with AbortError — not an error.
    if (err instanceof Error && err.name === "AbortError") {
      return;
    }
    console.error("Share failed", err);
  }
}

function EmptySuggestionState() {
  return (
    <div
      className="flex flex-col items-center justify-center gap-4 py-16 text-center"
      data-testid="empty-suggestion-state"
    >
      <p className="text-foreground text-xl font-semibold">No matches yet</p>
      <p className="text-muted-foreground max-w-sm">
        We couldn't find a match for your language yet — would you like to share
        this app with a friend?
      </p>
      <button
        className="bg-primary text-primary-foreground rounded-lg px-4 py-2 font-medium transition-opacity hover:opacity-90"
        data-testid="share-action"
        onClick={handleWebShare}
        type="button"
      >
        Share the app
      </button>
    </div>
  );
}

function RouteComponent() {
  const discoverQuery = useQuery(trpc.matching.discover.queryOptions({}));

  const partners = discoverQuery.data?.partners ?? [];

  if (discoverQuery.status === "pending") {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="border-primary h-8 w-8 animate-spin rounded-full border-b-2" />
      </div>
    );
  }

  if (partners.length === 0) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <h1 className="text-foreground mb-6 text-2xl font-bold">Suggestions</h1>
        <EmptySuggestionState />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="text-foreground mb-6 text-2xl font-bold">Suggestions</h1>
      <div className="flex flex-col gap-3">
        {partners.map((partner) => (
          <CandidateCard
            image={partner.image}
            interests={partner.interests}
            key={partner.userId}
            learningLanguages={partner.learningLanguages}
            name={partner.name}
            spokenLanguages={partner.spokenLanguages}
            userId={partner.userId}
          />
        ))}
      </div>
    </div>
  );
}
