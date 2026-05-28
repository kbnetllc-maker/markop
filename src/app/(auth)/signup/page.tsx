"use client"
import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import Link from "next/link"
import OAuthButtons from "@/components/auth/OAuthButtons"

export default function SignupPage() {
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState("")
  const supabase = createClient()

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError("")
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/api/auth/callback`,
        data: { signup: true },
      },
    })
    if (error) setError(error.message)
    else setSent(true)
    setLoading(false)
  }

  if (sent) {
    return (
      <div className="text-center fade-in">
        <div
          className="flex items-center justify-center rounded-full mx-auto mb-4"
          style={{ width: "48px", height: "48px", background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.25)" }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5"/>
          </svg>
        </div>
        <h2 className="text-white font-semibold mb-1" style={{ fontSize: "1.125rem" }}>Check your inbox</h2>
        <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
          Magic link sent to <span className="text-white">{email}</span>
        </p>
        <button
          onClick={() => { setSent(false); setEmail("") }}
          className="btn btn-ghost btn-sm mt-4"
        >
          Use a different email
        </button>
      </div>
    )
  }

  return (
    <div className="fade-in">
      <div style={{ marginBottom: "1.75rem" }}>
        <h1 className="text-white font-semibold" style={{ fontSize: "1.375rem", letterSpacing: "-0.01em", marginBottom: "0.3rem" }}>
          Start your free trial
        </h1>
        <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
          14 days free · No credit card required.
        </p>
      </div>

      <OAuthButtons />

      <div className="flex items-center gap-3" style={{ margin: "1.25rem 0" }}>
        <div style={{ flex: 1, height: "1px", background: "var(--color-border)" }} />
        <span style={{ fontSize: "0.75rem", color: "var(--color-text-3)" }}>or sign up with email</span>
        <div style={{ flex: 1, height: "1px", background: "var(--color-border)" }} />
      </div>

      <form onSubmit={handleSignup} style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
        <div>
          <label style={{ display: "block", fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "0.4rem", fontWeight: 500 }}>
            Work email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            required
            style={{ width: "100%", padding: "0.625rem 0.75rem" }}
          />
        </div>
        {error && (
          <p style={{ fontSize: "0.8125rem", color: "var(--color-danger)" }}>{error}</p>
        )}
        <button type="submit" disabled={loading || !email} className="btn btn-primary" style={{ width: "100%", padding: "0.65rem" }}>
          {loading ? <span className="spinner" /> : "Start free trial →"}
        </button>
        <p style={{ fontSize: "0.75rem", color: "var(--color-text-3)", textAlign: "center" }}>
          By signing up you agree to our terms of service.
        </p>
      </form>

      <p style={{ textAlign: "center", fontSize: "0.8125rem", color: "var(--color-text-muted)", marginTop: "1.5rem" }}>
        Already have an account?{" "}
        <Link href="/login" style={{ color: "var(--color-accent)" }}>
          Sign in
        </Link>
      </p>
    </div>
  )
}
