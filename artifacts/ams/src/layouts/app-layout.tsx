import * as React from "react"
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
  KeyRound,
  Eye,
  EyeOff,
  Menu,
  X,
  MessageSquare,
  FileDown,
} from "lucide-react"
import { useLogout } from "@workspace/api-client-react/api"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"

const ADMIN_LINKS = [
  { href: "/admin/dashboard",        label: "Dashboard",          icon: LayoutDashboard },
  { href: "/admin/applicants",       label: "Applicants",         icon: Users },
  { href: "/admin/schedules",        label: "Schedules",          icon: CalendarDays },
  { href: "/admin/aptitude",         label: "Aptitude Scores",    icon: ClipboardCheck },
  { href: "/admin/scores",           label: "Interview Scores",   icon: FileSpreadsheet },
  { href: "/admin/merit",            label: "Merit List",         icon: Award },
  { href: "/admin/reports",          label: "Reports",            icon: BarChart },
  { href: "/admin/panel-assignment", label: "Panel Assignment",   icon: UsersRound },
  { href: "/admin/audit",            label: "Audit Log",          icon: History },
  { href: "/admin/accommodation",    label: "Accommodation",      icon: BedDouble },
  { href: "/admin/settings",         label: "Schedule Settings",  icon: Settings },
  { href: "/admin/import",           label: "Import Applicants",  icon: FileDown },
  { href: "/admin/sms",              label: "Bulk SMS",           icon: MessageSquare },
  { href: "/admin/users",            label: "User Accounts",      icon: UserCog },
]

const INTERVIEWER_LINKS = [
  { href: "/interviewer/dashboard",  label: "Dashboard",           icon: LayoutDashboard },
  { href: "/interviewer/applicants", label: "Assigned Applicants", icon: Users },
]

const ACCOMMODATION_LINKS = [
  { href: "/accommodation/requests", label: "Accommodation",       icon: BedDouble },
]

const emptyCP = { current: "", next: "", confirm: "" }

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
  const { toast } = useToast()

  const [showMobileNav, setShowMobileNav] = React.useState(false)
  const [showCP, setShowCP] = React.useState(false)
  const [cpForm, setCpForm] = React.useState(emptyCP)
  const [cpLoading, setCpLoading] = React.useState(false)
  const [showCurrent, setShowCurrent] = React.useState(false)
  const [showNew, setShowNew] = React.useState(false)

  const handleLogout = async () => {
    try { await logoutMutation.mutateAsync() } catch {}
    logout()
    setLocation("/login")
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (cpForm.next.length < 6) {
      toast({ variant: "destructive", title: "New password must be at least 6 characters" })
      return
    }
    if (cpForm.next !== cpForm.confirm) {
      toast({ variant: "destructive", title: "Passwords do not match" })
      return
    }
    setCpLoading(true)
    try {
      const token = localStorage.getItem("ams_token")
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ currentPassword: cpForm.current, newPassword: cpForm.next }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ variant: "destructive", title: "Failed", description: data.error || "Could not change password" })
        return
      }
      toast({ title: "Password changed", description: "Your new password is active." })
      setShowCP(false)
      setCpForm(emptyCP)
    } catch {
      toast({ variant: "destructive", title: "Network error. Please try again." })
    } finally {
      setCpLoading(false)
    }
  }

  // Role-based redirect — must run in effect, never during render
  React.useEffect(() => {
    if (isLoading) return
    if (!user) { setLocation("/login"); return }
    if (!requiredRole) return

    const isAdmin         = user.role === "admin" || user.role === "principal"
    const isInterviewer   = user.role.startsWith("interviewer")
    const isAccommodation = user.role === "accommodation"

    if (requiredRole === "admin" && !isAdmin) {
      if (isInterviewer) setLocation("/interviewer/dashboard")
      else if (isAccommodation) setLocation("/accommodation/requests")
      else setLocation("/login")
      return
    }
    if (requiredRole === "interviewer" && !isInterviewer) {
      if (isAdmin) setLocation("/admin/dashboard")
      else if (isAccommodation) setLocation("/accommodation/requests")
      else setLocation("/login")
      return
    }
    if (requiredRole === "accommodation" && !isAccommodation && !isAdmin) {
      if (isInterviewer) setLocation("/interviewer/dashboard")
      else setLocation("/login")
    }
  }, [isLoading, user, requiredRole])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin h-10 w-10 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!user) return null

  // Determine if the current user is allowed in this section
  const isAdmin         = user.role === "admin" || user.role === "principal"
  const isInterviewer   = user.role.startsWith("interviewer")
  const isAccommodation = user.role === "accommodation"

  if (requiredRole === "admin" && !isAdmin) return null
  if (requiredRole === "interviewer" && !isInterviewer) return null
  if (requiredRole === "accommodation" && !isAccommodation && !isAdmin) return null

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
          {!isInterviewer && (
          <button
            onClick={() => { setCpForm(emptyCP); setShowCurrent(false); setShowNew(false); setShowCP(true) }}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-white transition-colors mb-1"
          >
            <KeyRound className="h-4 w-4" />
            Change My Password
          </button>
          )}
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
        <header className="flex h-14 items-center justify-between border-b bg-card px-4 md:hidden shadow-sm shrink-0">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="CNM" className="h-8 w-8 rounded-full object-cover" />
            <span className="font-bold text-foreground text-sm">AMS Portal</span>
          </div>
          <button
            onClick={() => setShowMobileNav(true)}
            className="flex items-center justify-center h-9 w-9 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {/* Mobile nav drawer */}
        <Sheet open={showMobileNav} onOpenChange={setShowMobileNav}>
          <SheetContent side="left" className="w-72 p-0 flex flex-col" style={{ background: "hsl(142 65% 16%)" }}>
            {/* Header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
              <img src="/logo.png" alt="CNM Tanoso" className="h-10 w-10 rounded-full object-cover shrink-0" />
              <div className="overflow-hidden leading-tight flex-1">
                <p className="text-xs font-bold text-white truncate">CNM Tanoso</p>
                <p className="text-[10px] truncate" style={{ color: "hsl(43 90% 65%)" }}>Admissions Portal</p>
              </div>
              <button onClick={() => setShowMobileNav(false)} className="text-white/60 hover:text-white p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="h-0.5 shrink-0" style={{ background: "hsl(43 90% 42%)" }} />

            {/* Nav links */}
            <div className="flex-1 overflow-y-auto py-4">
              <div className="px-4 mb-3">
                <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(43 90% 55%)" }}>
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
                      onClick={() => setShowMobileNav(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                        isActive
                          ? "font-semibold shadow-sm"
                          : "text-white/75 hover:bg-white/10 hover:text-white",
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
            <div className="border-t border-white/10 p-4" style={{ background: "hsl(142 65% 14%)" }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                  style={{ background: "hsl(43 90% 42%)", color: "hsl(142 65% 10%)" }}>
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="overflow-hidden">
                  <p className="truncate text-sm font-medium text-white">{user.name}</p>
                  <p className="truncate text-[11px]" style={{ color: "hsl(43 90% 65%)" }}>{user.role.replace(/_/g, " ")}</p>
                </div>
              </div>
              {!isInterviewer && (
              <button
                onClick={() => { setShowMobileNav(false); setTimeout(() => { setCpForm(emptyCP); setShowCurrent(false); setShowNew(false); setShowCP(true) }, 100) }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-white/75 hover:bg-white/10 hover:text-white transition-colors mb-1"
              >
                <KeyRound className="h-4 w-4" />
                Change My Password
              </button>
              )}
              <button
                onClick={() => { setShowMobileNav(false); handleLogout() }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-white/75 hover:bg-white/10 hover:text-white transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          </SheetContent>
        </Sheet>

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

      {/* ── Change My Password Dialog ─────────────────────────────────────── */}
      <Dialog open={showCP} onOpenChange={open => { if (!open) setShowCP(false) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              Change My Password
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleChangePassword} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label>Current Password</Label>
              <div className="relative">
                <Input
                  type={showCurrent ? "text" : "password"}
                  placeholder="Enter your current password"
                  value={cpForm.current}
                  onChange={e => setCpForm(f => ({ ...f, current: e.target.value }))}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowCurrent(v => !v)}
                  tabIndex={-1}
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>New Password</Label>
              <div className="relative">
                <Input
                  type={showNew ? "text" : "password"}
                  placeholder="At least 6 characters"
                  value={cpForm.next}
                  onChange={e => setCpForm(f => ({ ...f, next: e.target.value }))}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowNew(v => !v)}
                  tabIndex={-1}
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Confirm New Password</Label>
              <Input
                type="password"
                placeholder="Repeat new password"
                value={cpForm.confirm}
                onChange={e => setCpForm(f => ({ ...f, confirm: e.target.value }))}
                required
              />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setShowCP(false)}>Cancel</Button>
              <Button type="submit" disabled={cpLoading}>
                {cpLoading ? "Saving…" : "Change Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
