import { useForm } from "@tanstack/react-form";
import { useRouter } from "expo-router";
import { useToast } from "heroui-native";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import z from "zod";

import { authClient } from "@/lib/auth-client";
import { colors, goldButtonBackground } from "@/lib/colors";
import { openLegal } from "@/utils/open-legal";
import { queryClient } from "@/utils/trpc";

const OTP_RESEND_COOLDOWN = 60;
const BORDER = "#D9C9BC";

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

function GoldButton({
  onPress,
  disabled,
  label,
}: {
  onPress: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: goldButtonBackground(disabled, pressed),
        borderRadius: 50,
        paddingVertical: 18,
        alignItems: "center",
        opacity: disabled ? 0.7 : 1,
      })}
    >
      <Text
        className="font-manrope-bold text-[17px] tracking-[0.3px]"
        style={{ color: disabled ? colors.mutedText : colors.brandForeground }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function GhostButton({
  onPress,
  disabled,
  label,
}: {
  onPress: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <Pressable
      className="items-center py-2.5"
      disabled={disabled}
      onPress={onPress}
    >
      <Text
        className="font-manrope-md text-sm underline"
        style={{ color: disabled ? BORDER : colors.mutedText }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function FieldLabel({ children }: { children: string }) {
  return (
    <Text className="font-manrope-semi text-brand-muted-foreground mb-2 text-[11px] tracking-[1.8px] uppercase">
      {children}
    </Text>
  );
}

function InlineError({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <Text className="font-manrope text-destructive mt-1.5 text-[13px]">
      {message}
    </Text>
  );
}

export default function EnrolmentScreen() {
  const router = useRouter();
  const { toast } = useToast();
  const insets = useSafeAreaInsets();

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
            ? "This code has expired. Tap 'Resend code' to get a new one."
            : "Invalid code. Please check and try again."
        );
        return;
      }
      await queryClient.refetchQueries();
      router.replace("/(tabs)/home");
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
      toast.show({
        variant: "danger",
        label: result.error.message ?? "Failed to resend code",
      });
      return;
    }
    otpForm.reset();
    startResendCooldown();
    toast.show({ variant: "success", label: "New code sent to your email" });
  }

  if (step === "otp") {
    return (
      <View
        className="bg-background flex-1"
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="flex-1 px-8 pt-[72px] pb-10">
              <View className="mb-10">
                <Text className="font-caveat text-foreground text-[42px] leading-[46px]">
                  Check your{"\n"}inbox.
                </Text>
                <Text className="font-manrope text-brand-muted-foreground mt-3 text-[15px] leading-[22px] italic">
                  We sent a 6-digit code to{"\n"}
                  <Text
                    className="text-foreground font-manrope-semi"
                    style={{ fontStyle: "normal" }}
                  >
                    {email}
                  </Text>
                </Text>
              </View>

              <View className="mb-4">
                <FieldLabel>Verification code</FieldLabel>
                <otpForm.Field name="otp">
                  {(field) => (
                    <View>
                      <TextInput
                        autoComplete="one-time-code"
                        className="font-manrope-md text-foreground bg-brand-input rounded-2xl px-5 py-4"
                        keyboardType="number-pad"
                        maxLength={6}
                        onBlur={field.handleBlur}
                        onChangeText={(text) =>
                          field.handleChange(
                            text.replace(/\D/gu, "").slice(0, 6)
                          )
                        }
                        onSubmitEditing={otpForm.handleSubmit}
                        placeholder="123456"
                        placeholderTextColor={BORDER}
                        returnKeyType="go"
                        style={{
                          fontSize: 28,
                          letterSpacing: 8,
                          borderWidth: 2,
                          borderColor:
                            field.state.meta.errors.length > 0
                              ? colors.error
                              : BORDER,
                        }}
                        textContentType="oneTimeCode"
                        value={field.state.value}
                      />
                      {field.state.meta.errors.length > 0 && (
                        <InlineError
                          message={
                            field.state.meta.errors[0]?.message ??
                            String(field.state.meta.errors[0])
                          }
                        />
                      )}
                    </View>
                  )}
                </otpForm.Field>
                <InlineError message={otpServerError} />
              </View>

              <View className="flex-1" />

              <View className="gap-3">
                <otpForm.Subscribe
                  selector={(state) => ({ isSubmitting: state.isSubmitting })}
                >
                  {({ isSubmitting }) => (
                    <GoldButton
                      disabled={isSubmitting}
                      label={isSubmitting ? "Verifying…" : "Verify →"}
                      onPress={otpForm.handleSubmit}
                    />
                  )}
                </otpForm.Subscribe>

                <GhostButton
                  disabled={resendCooldown > 0}
                  label={
                    resendCooldown > 0
                      ? `Resend code in ${resendCooldown}s`
                      : "Resend code"
                  }
                  onPress={handleResend}
                />

                <GhostButton
                  label="Use a different email"
                  onPress={() => {
                    otpForm.reset();
                    setOtpServerError(null);
                    setStep("email");
                  }}
                />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <View
      className="bg-background flex-1"
      style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-1 px-8 pt-[72px] pb-10">
            <View className="mb-12">
              <Text className="font-manrope-semi text-brand-muted-foreground mb-[14px] text-[11px] tracking-[2px] uppercase">
                Sip&Speak
              </Text>
              <Text className="font-manrope-bold text-foreground text-[36px] leading-[42px]">
                {"Find a language buddy\nover "}
                <Text
                  className="font-caveat text-[44px] leading-[48px]"
                  style={{ color: colors.amberText }}
                >
                  koffie.
                </Text>
              </Text>
              <Text className="font-manrope text-brand-muted-foreground mt-[18px] text-[15px] leading-[23px]">
                Practise a language with someone who lives in Eindhoven. Meet in
                person. Message after.
              </Text>
            </View>

            <View className="mb-4">
              <FieldLabel>TU/e Email</FieldLabel>
              <emailForm.Field name="email">
                {(field) => (
                  <View>
                    <TextInput
                      autoCapitalize="none"
                      autoComplete="email"
                      className="font-manrope-md text-foreground bg-brand-input rounded-2xl px-5 py-4 text-base"
                      keyboardType="email-address"
                      onBlur={field.handleBlur}
                      onChangeText={(v) => {
                        setEmailServerError(null);
                        field.handleChange(v);
                      }}
                      onSubmitEditing={emailForm.handleSubmit}
                      placeholder="a.j.devries@student.tue.nl"
                      placeholderTextColor={BORDER}
                      returnKeyType="go"
                      style={{
                        borderWidth: 2,
                        borderColor:
                          field.state.meta.errors.length > 0
                            ? colors.error
                            : BORDER,
                      }}
                      textContentType="emailAddress"
                      value={field.state.value}
                    />
                    {field.state.meta.errors.length > 0 && (
                      <InlineError
                        message={
                          field.state.meta.errors[0]?.message ??
                          String(field.state.meta.errors[0])
                        }
                      />
                    )}
                  </View>
                )}
              </emailForm.Field>
              <InlineError message={emailServerError} />
              <Text className="font-manrope text-brand-muted-foreground mt-2 text-[13px] italic">
                We'll send a 6-digit code.
              </Text>
            </View>

            <View className="flex-1" />

            <View className="gap-4">
              <emailForm.Subscribe
                selector={(state) => ({ isSubmitting: state.isSubmitting })}
              >
                {({ isSubmitting }) => (
                  <GoldButton
                    disabled={isSubmitting}
                    label={isSubmitting ? "Sending…" : "Continue"}
                    onPress={emailForm.handleSubmit}
                  />
                )}
              </emailForm.Subscribe>

              <Text className="font-manrope text-brand-muted-foreground text-center text-[13px] leading-5">
                By joining you agree to our{" "}
                <Text
                  className="underline"
                  onPress={() => {
                    void openLegal("/terms");
                  }}
                >
                  Terms of Use
                </Text>{" "}
                and{" "}
                <Text
                  className="underline"
                  onPress={() => {
                    void openLegal("/community-code");
                  }}
                >
                  Community Code
                </Text>
                , and acknowledge our{" "}
                <Text
                  className="underline"
                  onPress={() => {
                    void openLegal("/privacy");
                  }}
                >
                  Privacy Statement
                </Text>
                .
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
