"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AngledCard } from "@/components/shared/AngledCard";
import { PubgAccuracyNotice } from "@/components/shared/PubgAccuracyNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErrors({});

    const form = new FormData(e.currentTarget);
    const payload = {
      phone: form.get("phone"),
      password: form.get("password"),
      pubgUid: form.get("pubgUid"),
      pubgIgn: form.get("pubgIgn"),
      pubgLevel: form.get("pubgLevel"),
      pubgRank: form.get("pubgRank"),
      referralCode: form.get("referralCode") || undefined,
    };

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      if (data.issues) setErrors(data.issues);
      toast.error(data.error ?? "Registration failed");
      return;
    }

    toast.success("Account created");
    router.push(searchParams.get("redirect") ?? "/app/dashboard");
    router.refresh();
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <AngledCard className="w-full max-w-md">
        <h1 className="mb-1 text-2xl font-bold">Create your account</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Register with your phone number and PUBG Mobile stats.
        </p>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field name="phone" label="Phone number" placeholder="03001234567" errors={errors.phone} />
          <Field
            name="password"
            label="Password"
            type="password"
            placeholder="At least 8 characters"
            errors={errors.password}
          />
          <Field name="pubgUid" label="PUBG UID" placeholder="5000000001" errors={errors.pubgUid} />
          <Field name="pubgIgn" label="PUBG In-Game Name" placeholder="ShadowSniper" errors={errors.pubgIgn} />
          <div className="grid grid-cols-2 gap-4">
            <Field name="pubgLevel" label="PUBG Level" type="number" placeholder="58" errors={errors.pubgLevel} />
            <Field name="pubgRank" label="PUBG Rank" placeholder="Crown" errors={errors.pubgRank} />
          </div>
          <PubgAccuracyNotice />
          <Field name="referralCode" label="Referral code (optional)" placeholder="ABCD123" />

          <Button type="submit" disabled={pending} className="mt-2 bg-gold text-black hover:bg-gold/90">
            {pending ? "Creating account..." : "Register"}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <a href="/login" className="text-pubg-yellow hover:underline">
            Login
          </a>
        </p>
      </AngledCard>
    </div>
  );
}

function Field({
  name,
  label,
  type = "text",
  placeholder,
  errors,
}: {
  name: string;
  label: string;
  type?: string;
  placeholder?: string;
  errors?: string[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} placeholder={placeholder} required={name !== "referralCode"} />
      {errors?.map((err) => (
        <p key={err} className="text-xs text-loss">
          {err}
        </p>
      ))}
    </div>
  );
}
