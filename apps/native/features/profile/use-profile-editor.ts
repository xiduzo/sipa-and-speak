import { useMutation, useQuery } from "@tanstack/react-query";
import * as Updates from "expo-updates";
import { useToast } from "heroui-native";
import { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { invalidateProfile } from "@/features/profile/keys";
import { pickAndEncodeProfilePicture } from "@/features/profile/profile-picture";
import { authClient } from "@/shared/auth-client";
import { queryClient, trpc } from "@/shared/trpc";

/**
 * The profile tab's view-model: server hydration of the editable fields, the
 * debounced identity save, the language / interest / account mutations, and
 * the app-update check. `ProfileModal` and its sections only render it.
 */
export function useProfileEditor(onDismiss: () => void) {
  const { toast } = useToast();
  authClient.useSession();

  const profileQuery = useQuery(trpc.profile.getMyProfile.queryOptions());

  const [nameInput, setNameInput] = useState("");
  const [surnameInput, setSurnameInput] = useState("");
  const [imageUri, setImageUri] = useState<string | undefined>();
  const [addingType, setAddingType] = useState<"spoken" | "learning" | null>(
    null
  );
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef(false);
  const nameFocusedRef = useRef(false);
  const surnameFocusedRef = useRef(false);
  const lastHydratedRef = useRef<{
    name: string | null;
    surname: string | null;
    image: string | null;
  }>({ name: null, surname: null, image: null });

  useEffect(() => {
    if (__DEV__) {
      return;
    }
    Updates.checkForUpdateAsync()
      .then(({ isAvailable }) => setUpdateAvailable(isAvailable))
      .catch(() => undefined);
  }, []);

  async function handleUpdate() {
    setIsUpdating(true);
    try {
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch {
      toast.show({
        variant: "danger",
        label: "Update failed. Try again later.",
      });
      setIsUpdating(false);
    }
  }

  useEffect(() => {
    if (!profileQuery.data) {
      return;
    }
    const { identity } = profileQuery.data;
    const serverName = identity?.name ?? null;
    const serverSurname = identity?.surname ?? null;
    const serverImage = identity?.image ?? null;
    const last = lastHydratedRef.current;
    const isPending = pendingSaveRef.current;

    if (serverName !== last.name && !nameFocusedRef.current && !isPending) {
      setNameInput(serverName ?? "");
      last.name = serverName;
    }
    if (
      serverSurname !== last.surname &&
      !surnameFocusedRef.current &&
      !isPending
    ) {
      setSurnameInput(serverSurname ?? "");
      last.surname = serverSurname;
    }
    if (serverImage !== last.image && !isPending) {
      setImageUri(serverImage ?? undefined);
      last.image = serverImage;
    }
  }, [profileQuery.data]);

  const setIdentityMutation = useMutation({
    ...trpc.profile.setIdentityProfile.mutationOptions(),
    onSuccess: () => invalidateProfile(queryClient),
    onSettled: () => {
      pendingSaveRef.current = false;
    },
    onError: (e) => {
      toast.show({
        variant: "danger",
        label: (e as { message?: string }).message ?? "Failed to save.",
      });
    },
  });

  const upsertLangMutation = useMutation({
    ...trpc.profile.upsertLanguage.mutationOptions(),
    onSuccess: () => invalidateProfile(queryClient),
    onError: () =>
      toast.show({ variant: "danger", label: "Failed to update language." }),
  });

  const removeLangMutation = useMutation({
    ...trpc.profile.removeLanguage.mutationOptions(),
    onSuccess: () => invalidateProfile(queryClient),
    onError: () =>
      toast.show({ variant: "danger", label: "Failed to remove language." }),
  });

  const toggleInterestMutation = useMutation({
    ...trpc.profile.toggleInterest.mutationOptions(),
    onSuccess: () => invalidateProfile(queryClient),
    onError: () =>
      toast.show({ variant: "danger", label: "Failed to update interest." }),
  });

  // #5 — permanent account deletion. On success, mirror the sign-out flow so the
  // AuthGuard sees the lost session and routes back to /enrolment.
  const deleteAccountMutation = useMutation({
    ...trpc.profile.deleteAccount.mutationOptions(),
    onSuccess: async () => {
      queryClient.clear();
      await authClient.signOut();
      onDismiss();
    },
    onError: (e) =>
      toast.show({
        variant: "danger",
        label:
          (e as { message?: string }).message ?? "Couldn't delete account.",
      }),
  });

  function saveIdentity(name: string, surname: string, image?: string) {
    const n = name.trim();
    const s = surname.trim();
    if (!(n && s)) {
      return;
    }
    pendingSaveRef.current = true;
    lastHydratedRef.current = {
      name: n,
      surname: s,
      image: image ?? null,
    };
    setIdentityMutation.mutate({ name: n, surname: s, imageUrl: image });
  }

  function scheduleIdentitySave(name: string, surname: string) {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    pendingSaveRef.current = true;
    saveTimeoutRef.current = setTimeout(() => {
      saveIdentity(name, surname, imageUri);
    }, 1200);
  }

  async function handlePickPicture() {
    const result = await pickAndEncodeProfilePicture();
    if (result.error) {
      toast.show({ variant: "danger", label: result.error });
      return;
    }
    if (result.imageDataUri) {
      setImageUri(result.imageDataUri);
      saveIdentity(nameInput, surnameInput, result.imageDataUri);
    }
  }

  const identity = profileQuery.data?.identity;
  const languages = profileQuery.data?.languages ?? [];
  const spokenLanguages = languages.filter((l) => l.type === "spoken");
  const learningLanguages = languages.filter((l) => l.type === "learning");
  const savedInterests = profileQuery.data?.interests ?? [];
  const allSelectedLanguages = languages.map((l) => l.language);

  // Each category must always retain at least one language (mirrors the
  // onboarding invariant + the server guard in removeLanguage). Block the
  // removal of the last one and explain why.
  function handleRemoveLanguage(language: string, type: "spoken" | "learning") {
    const remaining =
      type === "spoken" ? spokenLanguages.length : learningLanguages.length;
    if (remaining <= 1) {
      Alert.alert(
        "Keep at least one language",
        "You should always have at least one language in this category"
      );
      return;
    }
    removeLangMutation.mutate({ language, type });
  }

  return {
    toast,
    profileQuery,
    nameInput,
    setNameInput,
    surnameInput,
    setSurnameInput,
    imageUri,
    setImageUri,
    addingType,
    setAddingType,
    updateAvailable,
    isUpdating,
    nameFocusedRef,
    surnameFocusedRef,
    handleUpdate,
    upsertLangMutation,
    toggleInterestMutation,
    deleteAccountMutation,
    saveIdentity,
    scheduleIdentitySave,
    handlePickPicture,
    identity,
    spokenLanguages,
    learningLanguages,
    savedInterests,
    allSelectedLanguages,
    handleRemoveLanguage,
  };
}

export type ProfileEditor = ReturnType<typeof useProfileEditor>;
