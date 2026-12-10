import { createFileRoute } from "@tanstack/react-router";

import { SignInForm } from "@/auth";

export const Route = createFileRoute("/login")({
  component: SignInForm,
});
