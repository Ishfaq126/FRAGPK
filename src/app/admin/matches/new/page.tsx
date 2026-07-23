import { AngledCard } from "@/components/shared/AngledCard";
import { CreateMatchForm } from "@/components/admin/CreateMatchForm";

export default function NewMatchPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="mb-4 text-xl font-bold">Create Match</h1>
      <AngledCard>
        <CreateMatchForm />
      </AngledCard>
    </div>
  );
}
