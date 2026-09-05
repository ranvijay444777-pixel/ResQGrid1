import { auth } from "@/auth";
import { redirect } from "next/navigation";
import ChangePasswordForm from "@/components/ChangePasswordForm";

export default async function ChangePasswordPage() {
    const session = await auth();

    // Not logged in
    if (!session) {
        redirect("/login");
    }

    // Only root and responder can access this page
    if (
        session.user.role !== "root" &&
        session.user.role !== "responder"
    ) {
        redirect("/unauthorized");
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
            <ChangePasswordForm />
        </div>
    );
}