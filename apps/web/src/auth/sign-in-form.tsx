import { Button } from "@sip-and-speak/ui/components/button";
import { Input } from "@sip-and-speak/ui/components/input";
import { Label } from "@sip-and-speak/ui/components/label";
import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import z from "zod";

import { trpcClient } from "@/shared/trpc";
import { Loader } from "@/shared/ui/loader";

import { authClient } from "./auth-client";

const OTP_RESEND_COOLDOWN = 60;

const emailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
});

const otpSchema = z.object({
  otp: z
    .string()
    .trim()
    .min(1, "Code is required")
    .length(6, "Code must be 6 digits")
    .regex(/^\d+$/u, "Code must contain only digits"),
});

function isExpiredOtpError(message: string): boolean {
  return message.toLowerCase().includes("expir");
}

export function SignInForm() {
  const navigate = useNavigate({ from: "/login" });
  const { isPending } = authClient.useSession();

  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [emailServerError, setEmailServerError] = useState<string | null>(null);
  const [otpServerError, setOtpServerError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function startResendCooldown() {
    setResendCooldown(OTP_RESEND_COOLDOWN);
  }

  useEffect(() => {
    if (resendCooldown <= 0) {
      if (cooldownRef.current) {
        clearInterval(cooldownRef.current);
        cooldownRef.current = null;
      }
      return;
    }

    cooldownRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          if (cooldownRef.current) {
            clearInterval(cooldownRef.current);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (cooldownRef.current) {
        clearInterval(cooldownRef.current);
      }
    };
  }, [resendCooldown]);

  const emailForm = useForm({
    defaultValues: { email: "" },
    validators: { onSubmit: emailSchema },
    onSubmit: async ({ value }) => {
      setEmailServerError(null);
      const trimmedEmail = value.email.trim();

      const result = await authClient.emailOtp.sendVerificationOtp({
        email: trimmedEmail,
        type: "sign-in",
      });

      if (result.error) {
        setEmailServerError(
          result.error.message ?? "Failed to send code. Please try again."
        );
        return;
      }

      setEmail(trimmedEmail);
      startResendCooldown();
      setStep("otp");
    },
  });

  const otpForm = useForm({
    defaultValues: { otp: "" },
    validators: { onSubmit: otpSchema },
    onSubmit: async ({ value }) => {
      setOtpServerError(null);

      const result = await authClient.signIn.emailOtp({
        email,
        otp: value.otp.trim(),
      });

      if (result.error) {
        const message = result.error.message ?? "Invalid code";
        setOtpServerError(
          isExpiredOtpError(message)
            ? "This code has expired. Click 'Resend code' to get a new one."
            : "Invalid code. Please check and try again."
        );
        return;
      }

      // Moderators land in the back-of-house admin area. Students use the
      // native app, so everyone else goes back to the public landing page. A
      // failed check (network, etc.) falls back to the landing page too.
      let destination: "/" | "/admin" = "/";
      try {
        if (await trpcClient.moderation.amIModerator.query()) {
          destination = "/admin";
        }
      } catch {
        // keep the landing-page fallback
      }

      navigate({ to: destination });
      toast.success("Signed in successfully");
    },
  });

  async function handleResend() {
    if (resendCooldown > 0) {
      return;
    }
    setOtpServerError(null);

    const result = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "sign-in",
    });

    if (result.error) {
      toast.error(result.error.message ?? "Failed to resend code");
      return;
    }

    otpForm.reset();
    startResendCooldown();
    toast.success("New code sent to your email");
  }

  if (isPending) {
    return <Loader />;
  }

  if (step === "otp") {
    return (
      <div className="mx-auto mt-10 w-full max-w-md p-6">
        <h1 className="mb-2 text-center text-3xl font-bold">
          Check your email
        </h1>
        <p className="text-muted-foreground mb-6 text-center text-sm">
          A 6-digit code was sent to {email}
        </p>

        {otpServerError ? (
          <p className="mb-4 text-center text-sm text-red-500">
            {otpServerError}
          </p>
        ) : null}

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            otpForm.handleSubmit();
          }}
        >
          <otpForm.Field name="otp">
            {(field) => (
              <div className="space-y-2">
                <Label htmlFor={field.name}>Verification code</Label>
                <Input
                  autoComplete="one-time-code"
                  id={field.name}
                  inputMode="numeric"
                  maxLength={6}
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={(e) =>
                    field.handleChange(
                      e.target.value.replace(/\D/gu, "").slice(0, 6)
                    )
                  }
                  placeholder="123456"
                  type="text"
                  value={field.state.value}
                />
                {field.state.meta.errors.map((error) => (
                  <p className="text-sm text-red-500" key={error?.message}>
                    {error?.message}
                  </p>
                ))}
              </div>
            )}
          </otpForm.Field>

          <otpForm.Subscribe
            selector={(state) => ({
              canSubmit: state.canSubmit,
              isSubmitting: state.isSubmitting,
            })}
          >
            {({ canSubmit, isSubmitting }) => (
              <Button
                className="w-full"
                disabled={!canSubmit || isSubmitting}
                type="submit"
              >
                {isSubmitting ? "Verifying..." : "Verify code"}
              </Button>
            )}
          </otpForm.Subscribe>
        </form>

        <div className="mt-4 flex flex-col items-center gap-2">
          <Button
            className="w-full"
            disabled={resendCooldown > 0}
            onClick={handleResend}
            variant="ghost"
          >
            {resendCooldown > 0
              ? `Resend code in ${resendCooldown}s`
              : "Resend code"}
          </Button>
          <Button
            className="w-full"
            onClick={() => {
              otpForm.reset();
              setOtpServerError(null);
              setStep("email");
            }}
            variant="ghost"
          >
            Use a different email
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-10 w-full max-w-md p-6">
      <h1 className="mb-2 text-center text-3xl font-bold">
        Welcome to Sip&Speak
      </h1>
      <p className="text-muted-foreground mb-6 text-center text-sm">
        Enter your TU/e institutional email address to enrol or sign in
      </p>

      {emailServerError ? (
        <p className="mb-4 text-center text-sm text-red-500">
          {emailServerError}
        </p>
      ) : null}

      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          emailForm.handleSubmit();
        }}
      >
        <emailForm.Field name="email">
          {(field) => (
            <div className="space-y-2">
              <Label htmlFor={field.name}>TU/e email address</Label>
              <Input
                autoComplete="email"
                id={field.name}
                name={field.name}
                onBlur={field.handleBlur}
                onChange={(e) => {
                  setEmailServerError(null);
                  field.handleChange(e.target.value);
                }}
                placeholder="s.janssen@student.tue.nl"
                type="email"
                value={field.state.value}
              />
              {field.state.meta.errors.map((error) => (
                <p className="text-sm text-red-500" key={error?.message}>
                  {error?.message}
                </p>
              ))}
            </div>
          )}
        </emailForm.Field>

        <emailForm.Subscribe
          selector={(state) => ({
            canSubmit: state.canSubmit,
            isSubmitting: state.isSubmitting,
          })}
        >
          {({ canSubmit, isSubmitting }) => (
            <Button
              className="w-full"
              disabled={!canSubmit || isSubmitting}
              type="submit"
            >
              {isSubmitting ? "Sending code..." : "Continue"}
            </Button>
          )}
        </emailForm.Subscribe>
      </form>
    </div>
  );
}
