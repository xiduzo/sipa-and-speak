import { Button } from "@sip-and-speak/ui/components/button";
import { Input } from "@sip-and-speak/ui/components/input";
import { Label } from "@sip-and-speak/ui/components/label";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { authClient } from "@/lib/auth-client";
import type { RouterOutputs } from "@/utils/trpc";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/admin/locations")({
  component: RouteComponent,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({ to: "/login", throw: true });
    }
    return { session };
  },
});

type Venue = Pick<
  RouterOutputs["adminVenue"]["findAll"][number],
  "description" | "id" | "isActive" | "name"
>;

type FormMode = { type: "add" } | { type: "edit"; venue: Venue } | null;

function useVenueListInvalidation() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries(trpc.adminVenue.findAll.queryOptions());
}

function LocationForm({
  mode,
  onClose,
}: {
  mode: FormMode;
  onClose: () => void;
}) {
  const invalidate = useVenueListInvalidation();
  const initialVenue = mode?.type === "edit" ? mode.venue : null;

  const [name, setName] = useState(initialVenue?.name ?? "");
  const [description, setDescription] = useState(
    initialVenue?.description ?? ""
  );
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [coordError, setCoordError] = useState<string | null>(null);

  const createMutation = useMutation(
    trpc.adminVenue.create.mutationOptions({
      onSuccess: () => {
        toast.success("Location added");
        invalidate();
        onClose();
      },
      onError: (err) => {
        if (err.message.includes("already exists")) {
          setNameError("A location with this name already exists");
        } else {
          toast.error(err.message);
        }
      },
    })
  );

  const updateMutation = useMutation(
    trpc.adminVenue.update.mutationOptions({
      onSuccess: () => {
        toast.success("Location updated");
        invalidate();
        onClose();
      },
      onError: (err) => {
        if (err.message.includes("already exists")) {
          setNameError("A location with this name already exists");
        } else {
          toast.error(err.message);
        }
      },
    })
  );

  const isPending = createMutation.isPending || updateMutation.isPending;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNameError(null);
    setCoordError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError("Name is required");
      return;
    }

    if (mode?.type === "edit") {
      updateMutation.mutate({
        id: mode.venue.id,
        name: trimmedName,
        description: description.trim() || null,
      });
    } else {
      const lat = Number(latitude.trim());
      const lng = Number(longitude.trim());
      if (
        latitude.trim() === "" ||
        longitude.trim() === "" ||
        Number.isNaN(lat) ||
        Number.isNaN(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        setCoordError(
          "Enter a valid latitude (-90..90) and longitude (-180..180)"
        );
        return;
      }
      createMutation.mutate({
        name: trimmedName,
        description: description.trim() || undefined,
        latitude: lat,
        longitude: lng,
      });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card border-border w-full max-w-md rounded-2xl border p-6 shadow-xl">
        <h2 className="text-foreground mb-4 text-xl font-semibold">
          {mode?.type === "edit" ? "Edit location" : "Add location"}
        </h2>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1">
            <Label htmlFor="loc-name">Name</Label>
            <Input
              data-testid="location-name-input"
              disabled={isPending}
              id="loc-name"
              onChange={(e) => {
                setName(e.target.value);
                setNameError(null);
              }}
              placeholder="e.g. Metaforum Cantine"
              value={name}
            />
            {nameError ? (
              <p
                className="text-destructive text-sm"
                data-testid="location-name-error"
              >
                {nameError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="loc-desc">Description (optional)</Label>
            <Input
              data-testid="location-description-input"
              disabled={isPending}
              id="loc-desc"
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description of the location"
              value={description}
            />
          </div>

          {mode?.type !== "edit" && (
            <div className="flex flex-col gap-1">
              <div className="flex gap-2">
                <div className="flex flex-1 flex-col gap-1">
                  <Label htmlFor="loc-lat">Latitude</Label>
                  <Input
                    data-testid="location-latitude-input"
                    disabled={isPending}
                    id="loc-lat"
                    onChange={(e) => {
                      setLatitude(e.target.value);
                      setCoordError(null);
                    }}
                    placeholder="51.4483"
                    step="any"
                    type="number"
                    value={latitude}
                  />
                </div>
                <div className="flex flex-1 flex-col gap-1">
                  <Label htmlFor="loc-lng">Longitude</Label>
                  <Input
                    data-testid="location-longitude-input"
                    disabled={isPending}
                    id="loc-lng"
                    onChange={(e) => {
                      setLongitude(e.target.value);
                      setCoordError(null);
                    }}
                    placeholder="5.4903"
                    step="any"
                    type="number"
                    value={longitude}
                  />
                </div>
              </div>
              {coordError ? (
                <p
                  className="text-destructive text-sm"
                  data-testid="location-coord-error"
                >
                  {coordError}
                </p>
              ) : null}
            </div>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <Button
              disabled={isPending}
              onClick={onClose}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              data-testid="location-submit-btn"
              disabled={isPending}
              type="submit"
            >
              {mode?.type === "edit" ? "Save changes" : "Add location"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeactivateDialog({
  venue,
  onClose,
}: {
  venue: Venue;
  onClose: () => void;
}) {
  const invalidate = useVenueListInvalidation();
  const warningsQuery = useQuery(
    trpc.adminVenue.deactivateWarnings.queryOptions({ id: venue.id })
  );

  const deactivateMutation = useMutation(
    trpc.adminVenue.deactivate.mutationOptions({
      onSuccess: () => {
        toast.success(`"${venue.name}" has been deactivated`);
        invalidate();
        onClose();
      },
      onError: (err) => {
        toast.error(err.message);
        onClose();
      },
    })
  );

  const warnings = warningsQuery.data;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card border-border w-full max-w-md rounded-2xl border p-6 shadow-xl">
        <h2 className="text-foreground mb-2 text-xl font-semibold">
          Deactivate location?
        </h2>
        <p className="text-muted-foreground mb-4">
          "{venue.name}" will be hidden from the meetup proposal picker.
        </p>

        {warningsQuery.status === "pending" ? (
          <div className="flex items-center justify-center py-4">
            <div className="border-primary h-6 w-6 animate-spin rounded-full border-b-2" />
          </div>
        ) : (
          <>
            {warnings?.hasPendingProposals ? (
              <div
                className="mb-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-600"
                data-testid="pending-proposals-warning"
              >
                This location has unconfirmed meetup proposals. They will not be
                automatically cancelled, but students won't be able to select
                this location for new proposals.
              </div>
            ) : null}
            {warnings?.isLastActive ? (
              <div
                className="bg-destructive/10 border-destructive/20 text-destructive mb-3 rounded-xl border p-3 text-sm"
                data-testid="last-active-warning"
              >
                This is the last active location. After deactivation, students
                will be unable to create new meetup proposals.
              </div>
            ) : null}
          </>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={onClose} variant="outline">
            Cancel
          </Button>
          <Button
            data-testid="confirm-deactivate-btn"
            disabled={deactivateMutation.isPending}
            onClick={() => deactivateMutation.mutate({ id: venue.id })}
            variant="destructive"
          >
            Deactivate
          </Button>
        </div>
      </div>
    </div>
  );
}

function LocationRow({
  venue,
  onEdit,
}: {
  venue: Venue;
  onEdit: (v: Venue) => void;
}) {
  const [showDeactivateDialog, setShowDeactivateDialog] = useState(false);
  const invalidate = useVenueListInvalidation();

  const reactivateMutation = useMutation(
    trpc.adminVenue.reactivate.mutationOptions({
      onSuccess: () => {
        toast.success(`"${venue.name}" has been reactivated`);
        invalidate();
      },
      onError: (err) => toast.error(err.message),
    })
  );

  return (
    <>
      <div
        className="bg-card border-border flex items-start justify-between gap-4 rounded-2xl border p-4"
        data-testid="location-row"
      >
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <span
              className="text-foreground truncate font-semibold"
              data-testid="location-name"
            >
              {venue.name}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                venue.isActive
                  ? "bg-green-500/10 text-green-600"
                  : "bg-muted text-muted-foreground"
              }`}
              data-testid="location-status"
            >
              {venue.isActive ? "Active" : "Inactive"}
            </span>
          </div>
          {venue.description ? (
            <p
              className="text-muted-foreground text-sm"
              data-testid="location-description"
            >
              {venue.description}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            data-testid="location-edit-btn"
            onClick={() => onEdit(venue)}
            size="sm"
            variant="outline"
          >
            Edit
          </Button>
          {venue.isActive ? (
            <Button
              data-testid="location-deactivate-btn"
              onClick={() => setShowDeactivateDialog(true)}
              size="sm"
              variant="outline"
            >
              Deactivate
            </Button>
          ) : (
            <Button
              data-testid="location-reactivate-btn"
              disabled={reactivateMutation.isPending}
              onClick={() => reactivateMutation.mutate({ id: venue.id })}
              size="sm"
              variant="outline"
            >
              Reactivate
            </Button>
          )}
        </div>
      </div>

      {showDeactivateDialog ? (
        <DeactivateDialog
          onClose={() => setShowDeactivateDialog(false)}
          venue={venue}
        />
      ) : null}
    </>
  );
}

function RouteComponent() {
  const [formMode, setFormMode] = useState<FormMode>(null);
  const venuesQuery = useQuery(trpc.adminVenue.findAll.queryOptions());
  const venues = venuesQuery.data ?? [];

  return (
    <div className="mx-auto max-w-3xl p-6 sm:p-8">
      <PageHeader
        action={
          <Button
            data-testid="add-location-btn"
            onClick={() => setFormMode({ type: "add" })}
          >
            Add location
          </Button>
        }
        description="Create, edit, and deactivate the venues where meetups happen."
        eyebrow="back of house"
        title="Location catalog"
      />

      <LocationsListState
        isEmpty={venues.length === 0}
        isPending={venuesQuery.isPending}
      >
        <div className="flex flex-col gap-3" data-testid="locations-list">
          {venues.map((v) => (
            <LocationRow
              key={v.id}
              onEdit={(venue) => setFormMode({ type: "edit", venue })}
              venue={v}
            />
          ))}
        </div>
      </LocationsListState>

      {formMode ? (
        <LocationForm mode={formMode} onClose={() => setFormMode(null)} />
      ) : null}
    </div>
  );
}

function LocationsListState({
  isPending,
  isEmpty,
  children,
}: {
  isPending: boolean;
  isEmpty: boolean;
  children: ReactNode;
}) {
  if (isPending) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="border-primary h-8 w-8 animate-spin rounded-full border-b-2" />
      </div>
    );
  }
  if (isEmpty) {
    return (
      <p
        className="text-muted-foreground py-16 text-center"
        data-testid="empty-locations"
      >
        No locations yet. Add the first one.
      </p>
    );
  }
  return children;
}
