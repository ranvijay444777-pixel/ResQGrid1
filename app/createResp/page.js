import { auth } from "@/auth";
import { redirect } from "next/navigation";
import ResponderForm from "@/components/ResponderForm";

export default async function SamplePage() {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "root") {
    redirect("/unauthorized");
  }

  return (
    <div>
      <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
            <ResponderForm />
        </div>
    </div>
  );
}