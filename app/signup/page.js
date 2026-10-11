"use client"

import { useState } from "react"
import { registerUser } from "@/app/actions/register"
import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import Link from "next/link"

export default function SignUpPage() {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      const normalizedEmail = email.trim().toLowerCase()
      const formData = new FormData()
      formData.append("name", name.trim())
      formData.append("email", normalizedEmail)
      formData.append("password", password)

      const res = await registerUser(null, formData)

      if (res?.error) {
        setError(res.error)
        return
      }

      const signInRes = await signIn("credentials", {
        email: normalizedEmail,
        password,
        redirect: false,
      })

      if (signInRes?.error) {
        setError("Account created, but automatic sign-in failed. Please log in manually.")
      } else {
        router.push("/dashboard")
        router.refresh()
      }
    } catch (error) {
      console.error("Signup failed:", error)
      setError("Unable to complete signup right now. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>Create Account</h1>

        {error && <p style={styles.error}>{error}</p>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              required
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@example.com"
              required
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              required
              style={styles.input}
            />
          </div>

          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? "Creating account..." : "Sign Up"}
          </button>
        </form>

        <p style={styles.footerText}>
          Already have an account? <Link href="/login" style={styles.link}>Log In</Link>
        </p>
      </div>
    </main>
  )
}

const styles = {
  container: { display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", fontFamily: "sans-serif" },
  card: { padding: "2rem", border: "1px solid #ccc", borderRadius: "8px", width: "100%", maxWidth: "400px" },
  title: { marginTop: 0, marginBottom: "1.5rem" },
  error: { color: "red", fontSize: "0.875rem", marginBottom: "1rem" },
  form: { display: "flex", flexDirection: "column", gap: "1rem" },
  field: { display: "flex", flexDirection: "column", gap: "0.25rem" },
  input: { padding: "0.5rem", borderRadius: "4px", border: "1px solid #ccc" },
  button: { padding: "0.75rem", backgroundColor: "#10b981", color: "white", border: "none", borderRadius: "4px", cursor: "pointer", fontWeight: "bold" },
  footerText: { marginTop: "1.5rem", textAlign: "center", fontSize: "0.875rem" },
  link: { color: "#0070f3", textDecoration: "none" },
}