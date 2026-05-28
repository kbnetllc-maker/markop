export const dynamic = "force-dynamic"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex" style={{ background: "var(--color-bg)" }}>
      {/* Brand panel — hidden on mobile */}
      <div
        className="hidden lg:flex flex-col justify-between"
        style={{
          width: "420px",
          flexShrink: 0,
          background: "linear-gradient(160deg, #0d0d18 0%, #111128 60%, #0f0f1e 100%)",
          borderRight: "1px solid var(--color-border)",
          padding: "2.5rem",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Subtle background glow */}
        <div
          aria-hidden
          style={{
            position: "absolute",
            top: "-80px",
            left: "-80px",
            width: "400px",
            height: "400px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />
        <div
          aria-hidden
          style={{
            position: "absolute",
            bottom: "60px",
            right: "-40px",
            width: "300px",
            height: "300px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(16,185,129,0.05) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />

        {/* Logo */}
        <div className="flex items-center gap-2.5">
          <div
            className="flex items-center justify-center rounded-xl"
            style={{
              width: "36px",
              height: "36px",
              background: "var(--color-accent)",
              boxShadow: "0 0 20px rgba(99,102,241,0.4)",
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
            </svg>
          </div>
          <span className="text-white font-semibold text-base tracking-tight">MarkOp</span>
        </div>

        {/* Testimonial / value props */}
        <div>
          <p
            className="text-white font-medium leading-snug mb-6"
            style={{ fontSize: "1.25rem", letterSpacing: "-0.01em" }}
          >
            Your AI marketing operator — close more deals without burning more hours.
          </p>

          <div className="space-y-3">
            {[
              { icon: "⚡", text: "One command generates a full campaign" },
              { icon: "🧠", text: "Learns your brand voice over time" },
              { icon: "🔥", text: "Alerts you when a lead re-engages" },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3">
                <span style={{ fontSize: "1rem" }}>{item.icon}</span>
                <span style={{ fontSize: "0.875rem", color: "var(--color-text-2)" }}>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <p style={{ fontSize: "0.75rem", color: "var(--color-text-3)" }}>
          © 2026 MarkOp · AI-powered sales &amp; marketing
        </p>
      </div>

      {/* Form panel */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        {/* Mobile logo */}
        <div className="lg:hidden flex items-center gap-2 mb-8">
          <div
            className="flex items-center justify-center rounded-lg"
            style={{ width: "30px", height: "30px", background: "var(--color-accent)" }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
            </svg>
          </div>
          <span className="text-white font-semibold text-sm">MarkOp</span>
        </div>

        <div className="w-full" style={{ maxWidth: "380px" }}>
          {children}
        </div>
      </div>
    </div>
  )
}
