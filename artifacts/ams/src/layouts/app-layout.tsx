import { Link, useLocation } from "wouter"
import { useAuth } from "@/hooks/use-auth"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  ClipboardCheck,
  FileSpreadsheet,
  Award,
  BarChart,
  History,
  LogOut,
  Building,
  UserCog,
  BedDouble,
  Settings,
  UsersRound,
} from "lucide-react"
import { useLogout } from "@workspace/api-client-react/api"

const ADMIN_LINKS = [
  { href: "/admin/dashboard",  label: "Dashboard",       icon: LayoutDashboard },
  { href: "/admin/applicants", label: "Applicants",       icon: Users },
  { href: "/admin/schedules",  label: "Schedules",        icon: CalendarDays },
  { href: "/admin/aptitude",   label: "Aptitude Scores",  icon: ClipboardCheck },
  { href: "/admin/scores",     label: "Interview Scores", icon: FileSpreadsheet },
  { href: "/admin/merit",      label: "Merit List",       icon: Award },
  { href: "/admin/reports",    label: "Reports",          icon: BarChart },
  { href: "/admin/panel-assignment", label: "Panel Assignment",   icon: UsersRound },
  { href: "/admin/audit",           label: "Audit Log",          icon: History },
  { href: "/admin/accommodation",   label: "Accommodation",      icon: BedDouble },
  { href: "/admin/settings",        label: "Schedule Settings",  icon: Settings },
  { href: "/admin/users",           label: "User Accounts",      icon: UserCog },
]

const INTERVIEWER_LINKS = [
  { href: "/interviewer/dashboard",  label: "Dashboard",          icon: LayoutDashboard },
  { href: "/interviewer/applicants", label: "Assigned Applicants", icon: Users },
]

const ACCOMMODATION_LINKS = [
  { href: "/accommodation/requests", label: "Accommodation",      icon: BedDouble },
]

export default function AppLayout({
  children,
  requiredRole,
}: {
  children: React.ReactNode
  requiredRole?: string
}) {
  const { user, isLoading, logout } = useAuth()
  const [location, setLocation] = useLocation()
  const logoutMutation = useLogout()

  const handleLogout = async () => {
    try { await logoutMutation.mutateAsync() } catch {}
    logout()
    setLocation("/login")
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin h-10 w-10 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!user) {
    setLocation("/login")
    return null
  }

  // Role-based guard
  if (requiredRole) {
    const isAdmin         = user.role === "admin" || user.role === "principal"
    const isInterviewer   = user.role.startsWith("interviewer")
    const isAccommodation = user.role === "accommodation"

    if (requiredRole === "admin" && !isAdmin) {
      if (isInterviewer) setLocation("/interviewer/dashboard")
      else if (isAccommodation) setLocation("/accommodation/requests")
      else setLocation("/login")
      return null
    }
    if (requiredRole === "interviewer" && !isInterviewer) {
      if (isAdmin) setLocation("/admin/dashboard")
      else if (isAccommodation) setLocation("/accommodation/requests")
      else setLocation("/login")
      return null
    }
    if (requiredRole === "accommodation" && !isAccommodation && !isAdmin) {
      if (isInterviewer) setLocation("/interviewer/dashboard")
      else setLocation("/login")
      return null
    }
  }

  const links =
    (user.role === "admin" || user.role === "principal")
      ? ADMIN_LINKS
      : user.role === "accommodation"
        ? ACCOMMODATION_LINKS
        : INTERVIEWER_LINKS

  const sectionLabel =
    user.role === "admin"
      ? "Administration"
      : user.role === "principal"
        ? "Principal"
        : user.role === "accommodation"
          ? "Accommodation"
          : "Interviewer"

  return (
    <div className="flex h-screen w-full bg-accent/30 overflow-hidden">

      {/* ── Sidebar ──────────────────────────────────────────────────────── */}
      <div className="hidden w-64 flex-col bg-sidebar text-sidebar-foreground md:flex shrink-0 shadow-lg z-10">

        {/* Logo header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-sidebar-border"
             style={{ background: "linear-gradient(135deg, hsl(142 65% 14%) 0%, hsl(142 65% 18%) 100%)" }}>
          <img
            src="/logo.png"
            alt="CNM Tanoso"
            className="h-11 w-11 rounded-full object-cover ring-2 shrink-0"
            style={{ ringColor: "hsl(43 90% 42% / 0.7)" }}
          />
          <div className="overflow-hidden leading-tight">
            <p className="text-xs font-bold text-white truncate">CNM Tanoso</p>
            <p className="text-[10px] truncate" style={{ color: "hsl(43 90% 65%)" }}>
              Admissions Portal
            </p>
          </div>
        </div>

        {/* Gold accent line */}
        <div className="h-0.5 shrink-0" style={{ background: "hsl(43 90% 42%)" }} />

        {/* Nav links */}
        <div className="flex-1 overflow-y-auto py-4">
          <div className="px-4 mb-3">
            <p className="text-[10px] font-semibold uppercase tracking-widest"
               style={{ color: "hsl(43 90% 55%)" }}>
              {sectionLabel}
            </p>
          </div>
          <nav className="space-y-0.5 px-2">
            {links.map((link) => {
              const isActive = location.startsWith(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "text-sidebar-primary-foreground font-semibold shadow-sm"
                      : "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-white",
                  )}
                  style={isActive ? { background: "hsl(43 90% 42%)", color: "hsl(142 65% 10%)" } : {}}
                >
                  <link.icon className="h-4 w-4 shrink-0" />
                  {link.label}
                </Link>
              )
            })}
          </nav>
        </div>

        {/* User footer */}
        <div className="border-t border-sidebar-border p-4"
             style={{ background: "hsl(142 65% 14%)" }}>
          <div className="flex items-center gap-3 mb-3">
            <div
              className="h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
              style={{ background: "hsl(43 90% 42%)", color: "hsl(142 65% 10%)" }}
            >
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="truncate text-sm font-medium text-white">{user.name}</p>
              <p className="truncate text-[11px]" style={{ color: "hsl(43 90% 65%)" }}>
                {user.role.replace(/_/g, " ")}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </div>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden">

        {/* Mobile header */}
        <header className="flex h-14 items-center justify-between border-b bg-card px-4 md:hidden shadow-sm">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="CNM" className="h-8 w-8 rounded-full object-cover" />
            <span className="font-bold text-foreground text-sm">AMS Portal</span>
          </div>
          <button onClick={handleLogout} className="text-sm font-medium text-muted-foreground">
            Logout
          </button>
        </header>

        {/* Desktop top-bar */}
        <header className="hidden h-14 items-center justify-between border-b bg-card px-8 md:flex shrink-0">
          <div className="flex items-center text-sm text-muted-foreground gap-2">
            <Building className="h-4 w-4" />
            College of Nursing and Midwifery, Tanoso – Ahafo Region
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground">Academic Year:</span>
            <span
              className="font-semibold px-3 py-0.5 rounded-full text-xs"
              style={{ background: "hsl(43 90% 42% / 0.12)", color: "hsl(43 70% 32%)" }}
            >
              2026 / 2027
            </span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-6xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
