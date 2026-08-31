import { auth, signOut } from "@/auth"
import { redirect } from "next/navigation"

export default async function DashboardPage() {
  const session = await auth()

  // Protect the route on the server
  if (!session?.user) {
    redirect("/login")
  }

  return (
    <main style={styles.container}>
      <header style={styles.header}>
        <h1>Dashboard</h1>
        <form
          action={async () => {
            "use server"
            await signOut({ redirectTo: "/login" })
          }}
        >
          <button type="submit" style={styles.logoutBtn}>
            Sign Out
          </button>
        </form>
      </header>

      <section style={styles.content}>
        <h2>Welcome, {session.user.name || "User"}!</h2>
        <p>You have successfully logged in using Auth.js with Mongoose.</p>

        <div style={styles.card}>
          <h3>User Profile Details</h3>
          <pre style={styles.json}>{JSON.stringify(session.user, null, 2)}</pre>
        </div>
      </section>
    </main>
  )
}

const styles = {
  container: { padding: "2rem", maxWidth: "800px", margin: "0 auto", fontFamily: "sans-serif" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #eee", pb: "1rem" },
  logoutBtn: { padding: "0.5rem 1rem", backgroundColor: "#e53e3e", color: "white", border: "none", borderRadius: "4px", cursor: "pointer" },
  content: { marginTop: "2rem" },
  card: { padding: "1rem", backgroundColor: "#f7f9fa", borderRadius: "6px", marginTop: "1rem" },
  json: { padding: "1rem", backgroundColor: "#e2e8f0", borderRadius: "4px", overflowX: "auto" },
}