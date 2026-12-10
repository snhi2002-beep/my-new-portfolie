const { z } = require("zod");

const emailSchema = z.string().trim().email("Enter a valid email address.").max(254).transform((value) => value.toLowerCase());

const passwordSchema = z.string()
  .min(12, "Your password must contain at least 12 characters.")
  .max(128, "Your password must be 128 characters or fewer.");

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{40,128}$/, "This link is invalid or has expired.");

const registerSchema = z.object({
  displayName: z.string().trim().min(2, "Enter a name with at least 2 characters.").max(80, "Name must be 80 characters or fewer."),
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  message: "The passwords do not match.",
  path: ["confirmPassword"],
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(128),
});

const emailOnlySchema = z.object({
  email: emailSchema,
});

const resetPasswordSchema = z.object({
  token: tokenSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  message: "The passwords do not match.",
  path: ["confirmPassword"],
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(128),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  message: "The passwords do not match.",
  path: ["confirmPassword"],
});

module.exports = {
  emailSchema,
  passwordSchema,
  tokenSchema,
  registerSchema,
  loginSchema,
  emailOnlySchema,
  resetPasswordSchema,
  changePasswordSchema,
};
