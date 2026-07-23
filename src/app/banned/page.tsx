import { AngledCard } from "@/components/shared/AngledCard";

export default function BannedPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <AngledCard className="w-full max-w-md text-center">
        <h1 className="mb-2 text-2xl font-bold text-loss">Account Banned</h1>
        <p className="text-sm text-muted-foreground">
          Your account has been suspended. If you believe this is a mistake,
          contact platform support.
        </p>
      </AngledCard>
    </div>
  );
}
