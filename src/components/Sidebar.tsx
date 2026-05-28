"use client"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import {
  LayoutDashboard, Terminal, Megaphone, Users,
  GitBranch, Inbox, BarChart3, Settings, Zap, LogOut,
  Sparkles, Package, Brain, Building2,
} from "lucide-react"

const NAV = [
  { href: "/dashboard",     icon: LayoutDashboard, label: "Dashboard" },
  { href: "/command",       icon: Terminal,        label: "Command" },
  { href: "/campaign-kits", icon: Package,         label: "Campaign Kits" },
  { href: "/campaigns",     icon: Megaphone,       label: "Campaigns" },
  { href: "/leads",         icon: Users,           label: "Leads" },
  { href: "/pipeline",      icon: GitBranch,       label: "Pipeline" },
  { href: "/inbox",         icon: Inbox,           label: "Inbox" },
  { href: "/analytics",     icon: BarChart3,       label: "Analytics" },
  { href: "/brand-brain",   icon: Brain,           label: "Brand Brain" },
  { href: "/ai-tools",      icon: Sparkles,        label: "AI Tools" },
]

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [isAgency, setIsAgency] = useState(false)
  const [userEmail, setUserEmail] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || cancelled) return
      if (!cancelled) setUserEmail(user.email ?? null)
      const { data } = await supabase
        .from("agencies")
        .select("id")
        .eq("owner_user_id", user.id)
        .maybeSingle()
      if (!cancelled) setIsAgency(!!data)
    })()
    return () => { cancelled = true }
  }, [supabase])

  async function signOut() {
    await supabase.auth.signOut()
    router.push("/login")
  }

  const navItems = isAgency
    ? [...NAV, { href: "/agency", icon: Building2, label: "Agency" }]
    : NAV

  const initials = userEmail ? userEmail[0].toUpperCase() : "?"

  return (
    <aside
      className="flex flex-col h-screen shrink-0"
      style={{
        width: "var(--sidebar-width, 208px)",
        background: "var(--color-surface)",
        borderRight: "1px solid var(--color-border)",
      }}
    >
      {/* Logo */}
      <div
        className="flex items-center gap-2.5 px-4"
        style={{ height: "56px", borderBottom: "1px solid var(--color-border)", flexShrink: 0 }}
      >
        <div
          className="flex items-center justify-center rounded-lg shrink-0"
          style={{ width: "28px", height: "28px", background: "var(--color-accent)" }}
        >
          <Zap className="text-white" style={{ width: "13px", height: "13px" }} />
        </div>
        <span className="text-white font-semibold text-sm hidden lg:block tracking-tight">MarkOp</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-2 overflow-y-auto scrollbar-hide" style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
        {navItems.map(({ href, icon: Icon, label }) => {
          const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 rounded-md transition-colors"
              style={{
                padding: "0.45rem 0.625rem",
                fontSize: "0.8125rem",
                fontWeight: active ? 600 : 500,
                color: active ? "var(--color-accent-hover)" : "var(--color-text-2)",
                background: active ? "rgba(99,102,241,0.12)" : "transparent",
                textDecoration: "none",
              }}
              onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = "rgba(255,255,255,0.04)" }}
              onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent" }}
            >
              <Icon style={{ width: "15px", height: "15px", flexShrink: 0 }} />
              <span className="hidden lg:block truncate">{label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Bottom: settings + user */}
      <div style={{ borderTop: "1px solid var(--color-border)", padding: "0.5rem 0.5rem 0.625rem", flexShrink: 0 }}>
        <Link
          href="/settings"
          className="flex items-center gap-3 rounded-md transition-colors"
          style={{
            padding: "0.45rem 0.625rem",
            fontSize: "0.8125rem",
            fontWeight: 500,
            color: pathname === "/settings" ? "var(--color-accent-hover)" : "var(--color-text-2)",
            background: pathname === "/settings" ? "rgba(99,102,241,0.12)" : "transparent",
            textDecoration: "none",
            marginBottom: "0.25rem",
          }}
          onMouseEnter={(e) => { if (pathname !== "/settings") e.currentTarget.style.background = "rgba(255,255,255,0.04)" }}
          onMouseLeave={(e) => { if (pathname !== "/settings") e.currentTarget.style.background = "transparent" }}
        >
          <Settings style={{ width: "15px", height: "15px", flexShrink: 0 }} />
          <span className="hidden lg:block">Settings</span>
        </Link>

        {/* User row */}
        <button
          onClick={signOut}
          className="flex items-center gap-2.5 w-full rounded-md group"
          style={{
            padding: "0.45rem 0.625rem",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            textAlign: "left",
            transition: "background var(--transition)",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.04)" }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent" }}
          title="Sign out"
        >
          {/* Avatar */}
          <div
            className="flex items-center justify-center rounded-full shrink-0"
            style={{
              width: "22px",
              height: "22px",
              background: "rgba(99,102,241,0.2)",
              border: "1px solid rgba(99,102,241,0.3)",
              fontSize: "0.65rem",
              fontWeight: 700,
              color: "var(--color-accent-hover)",
            }}
          >
            {initials}
          </div>
          <span
            className="hidden lg:block truncate"
            style={{ fontSize: "0.75rem", color: "var(--color-text-3)", flex: 1, minWidth: 0 }}
          >
            {userEmail ?? "Sign out"}
          </span>
          <LogOut
            className="hidden lg:block shrink-0 group-hover:text-slate-300"
            style={{ width: "13px", height: "13px", color: "var(--color-text-3)", transition: "color var(--transition)" }}
          />
        </button>
      </div>
    </aside>
  )
}
