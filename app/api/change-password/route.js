import { auth } from "@/auth";
import {dbConnect} from "@/lib/dbConnect";
import User from "@/models/User";
import bcrypt from "bcryptjs";

export async function POST(request) {
    try {
        // Check authentication
        const session = await auth();

        if (!session) {
            return Response.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Only responders and root can change passwords
        if (
            session.user.role !== "responder" &&
            session.user.role !== "root"
        ) {
            return Response.json(
                { error: "Forbidden" },
                { status: 403 }
            );
        }

        const { currentPassword, newPassword } = await request.json();

        // Validate input
        if (!currentPassword || !newPassword) {
            return Response.json(
                { error: "All fields are required" },
                { status: 400 }
            );
        }

        if (newPassword.length < 6) {
            return Response.json(
                { error: "New password must be at least 6 characters" },
                { status: 400 }
            );
        }

        await dbConnect();

        // Get the currently logged-in user
        const user = await User.findOne({
            email: session.user.email,
        });

        if (!user) {
            return Response.json(
                { error: "User not found" },
                { status: 404 }
            );
        }

        // Verify current password
        const isValid = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!isValid) {
            return Response.json(
                { error: "Current password is incorrect" },
                { status: 401 }
            );
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password
        user.password = hashedPassword;
        await user.save();

        return Response.json(
            { message: "Password changed successfully" },
            { status: 200 }
        );

    } catch (error) {
        console.error("Change password error:", error);

        return Response.json(
            { error: "Failed to change password" },
            { status: 500 }
        );
    }
}