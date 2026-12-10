import z from "zod";

export const OTP_RESEND_COOLDOWN = 60;

export const emailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
});

export const otpSchema = z.object({
  otp: z
    .string()
    .trim()
    .min(1, "Code is required")
    .length(6, "Code must be 6 digits")
    .regex(/^\d+$/u, "Code must contain only digits"),
});

export function isExpiredOtpError(message: string): boolean {
  return message.toLowerCase().includes("expir");
}
