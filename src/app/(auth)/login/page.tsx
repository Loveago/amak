"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthShell, AuthFooterLink } from "@/components/auth/auth-shell";
import { useToast } from "@/components/toast";
import { Spinner } from "@/components/shared";
import {
  Mail,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
} from "lucide-react";

export default function LoginPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // OTP State
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [otpTicket, setOtpTicket] = useState<string>("");
  const [otpEmail, setOtpEmail] = useState<string>("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState<string>("");
  const [verifyingOtp, setVerifyingOtp] = useState<boolean>(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setEmailError(null);
    setPasswordError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEmailError("Enter a valid email");
      return;
    }
    if (!password) {
      setPasswordError("Password is required");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(json.error ?? "Login failed");
        return;
      }

      if (json.requireOtp) {
        setStep("otp");
        setOtpTicket(json.otpTicket ?? json.ticket ?? "");
        setOtpEmail(json.email ?? cleanEmail);
        if (json.devOtp) setDevOtp(json.devOtp);
        toast("One-Time Passcode sent to your email", "info");
        return;
      }

      toast("Signed in successfully", "success");
      window.location.assign("/dashboard");
    } catch {
      setServerError("An unexpected connection error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.length !== 6) {
      toast("Please enter the 6-digit code", "error");
      return;
    }
    setVerifyingOtp(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otpTicket, code: otpCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error ?? "OTP verification failed", "error");
        return;
      }
      toast("Signed in successfully", "success");
      window.location.assign("/dashboard");
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <AuthShell
      title={step === "credentials" ? "Sign in to your account" : "Enter security code"}
      subtitle={
        step === "credentials"
          ? "Access your ABK reseller console and wallet"
          : `Check ${otpEmail} for your 6-digit passcode`
      }
    >
      <div className="space-y-4">
        {serverError && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3 py-2.5 text-xs text-red-700 dark:text-red-400">
            {serverError}
          </div>
        )}

        {step === "credentials" ? (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {/* Email Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-xs font-medium text-[#12251e] dark:text-[#f0f7f1]"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#496056] dark:text-[#a5bdb0] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 rounded-lg bg-[#f4f7f2] dark:bg-[#101c18] border border-[#d9e3da] dark:border-[#2b4539] pl-9 pr-3 text-sm text-[#12251e] dark:text-[#f0f7f1] placeholder:text-[#496056]/60 dark:placeholder:text-[#a5bdb0]/60 outline-none focus:border-brand-700 dark:focus:border-brand-500 focus:ring-2 focus:ring-brand-700/15 dark:focus:ring-brand-500/20 transition-colors"
                />
              </div>
              {emailError && (
                <p className="text-xs text-red-600 dark:text-red-400">{emailError}</p>
              )}
            </div>

            {/* Password Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-[#12251e] dark:text-[#f0f7f1]"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-brand-700 hover:text-brand-800 dark:text-brand-400 dark:hover:text-brand-300 hover:underline underline-offset-4"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#496056] dark:text-[#a5bdb0] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full h-10 rounded-lg bg-[#f4f7f2] dark:bg-[#101c18] border border-[#d9e3da] dark:border-[#2b4539] pl-9 pr-10 text-sm text-[#12251e] dark:text-[#f0f7f1] placeholder:text-[#496056]/60 dark:placeholder:text-[#a5bdb0]/60 outline-none focus:border-brand-700 dark:focus:border-brand-500 focus:ring-2 focus:ring-brand-700/15 dark:focus:ring-brand-500/20 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#496056] hover:text-[#12251e] dark:text-[#a5bdb0] dark:hover:text-[#f0f7f1]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {passwordError && (
                <p className="text-xs text-red-600 dark:text-red-400">{passwordError}</p>
              )}
            </div>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-10 rounded-lg bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:text-brand-950 dark:hover:bg-brand-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Spinner className="h-4 w-4 text-white" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2 text-center">
              <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#e8eee7] dark:bg-[#1d342a] text-brand-700 dark:text-brand-400">
                <KeyRound className="h-5 w-5" />
              </div>
              {devOtp && (
                <div className="rounded-lg border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-xs font-mono text-amber-800 dark:text-amber-300">
                  Development OTP: <strong>{devOtp}</strong>
                </div>
              )}
            </div>

            <input
              type="text"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              className="w-full h-11 text-center text-lg font-mono tabular-nums tracking-[0.3em] rounded-lg bg-[#f4f7f2] dark:bg-[#101c18] border border-[#d9e3da] dark:border-[#2b4539] text-[#12251e] dark:text-[#f0f7f1] outline-none focus:border-brand-700 dark:focus:border-brand-500 focus:ring-2 focus:ring-brand-700/15 dark:focus:ring-brand-500/20"
            />

            <button
              type="button"
              onClick={handleVerifyOtp}
              disabled={verifyingOtp || otpCode.length !== 6}
              className="w-full h-10 rounded-lg bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:text-brand-950 dark:hover:bg-brand-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {verifyingOtp ? (
                <Spinner className="h-4 w-4 text-white" />
              ) : (
                <span>Verify &amp; Enter Dashboard</span>
              )}
            </button>
          </div>
        )}
      </div>

      <AuthFooterLink
        href="/register"
        prompt="Don't have an account?"
        cta="Create an account"
      />
    </AuthShell>
  );
}
