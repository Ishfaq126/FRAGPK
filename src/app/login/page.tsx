"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AngledCard } from "@/components/shared/AngledCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const roleHome: Record<string, string> = {
  ADMIN: "/admin/overview",
  FREELANCER: "/moderator/dashboard",
  PLAYER: "/app/dashboard",
};

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const payload = { phone: form.get("phone"), password: form.get("password") };

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      setError(data.error ?? "Login failed");
      toast.error(data.error ?? "Login failed");
      return;
    }

    toast.success("Welcome back");
    router.push(searchParams.get("redirect") ?? roleHome[data.role] ?? "/app/dashboard");
    router.refresh();
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <AngledCard className="w-full max-w-md">
        <h1 className="mb-1 text-2xl font-bold">Login</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Sign in with your phone number and password.
        </p>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone">Phone number</Label>
            <Input id="phone" name="phone" placeholder="03001234567" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" required />
          </div>

          {error && <p className="text-sm text-loss">{error}</p>}

          <Button type="submit" disabled={pending} className="mt-2 bg-gold text-black hover:bg-gold/90">
            {pending ? "Signing in..." : "Login"}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <a href="/register" className="text-pubg-yellow hover:underline">
            Register
          </a>
        </p>
      </AngledCard>
    </div>
  );
}
