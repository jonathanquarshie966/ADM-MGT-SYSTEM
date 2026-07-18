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
  MessageSquare,
  History,
  LogOut,
  ShieldCheck,
  Building,
} from "lucide-react"
import { useLogout } from "@workspace/api-client-react/api"

const ADMIN_LINKS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/applicants", label: "Applicants", icon: Users },
  { href: "/admin/schedules", label: "Schedules", icon: CalendarDays },
  { href: "/admin/aptitude", label: "Aptitude Scores", icon: ClipboardCheck },
  { href: "/admin/scores", label: "Interview Scores", icon: FileSpreadsheet },
  { href: "/admin/merit", label: "Merit List", icon: Award },
  { href: "/admin/reports", label: "Reports", icon: BarChart },
  { href: "/admin/sms", label: "Bulk SMS", icon: MessageSquare },
  { href: "/admin/audit", label: "Audit Log", icon: History },
]

const INTERVIEWER_LINKS = [
  { href: "/interviewer/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/interviewer/applicants", label: "Assigned Applicants", icon: Users },
]

export default function AppLayout({ children, requiredRole }: { children: React.ReactNode; requiredRole?: string }) {
  const { user, isLoading, logout } = useAuth()
  const [location, setLocation] = useLocation()
  const logoutMutation = useLogout()

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync()
    } catch (e) {}
    logout()
    setLocation("/login")
  }

  const links = user?.role === "admin" ? ADMIN_LINKS : INTERVIEWER_LINKS

  // While the auth token is being verified, show a full-screen spinner
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin h-10 w-10 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    )
  }

  // No authenticated user → redirect to login
  if (!user) {
    setLocation("/login")
    return null
  }

  // Role-based guard
  if (requiredRole) {
    const isAdmin = user.role === "admin"
    const isInterviewer = user.role.startsWith("interviewer")
    if (requiredRole === "admin" && !isAdmin) {
      setLocation(isInterviewer ? "/interviewer/dashboard" : "/login")
      return null
    }
    if (requiredRole === "interviewer" && !isInterviewer) {
      setLocation(isAdmin ? "/admin/dashboard" : "/login")
      return null
    }
  }

  return (
    <div className="flex h-screen w-full bg-accent/30 overflow-hidden">
      {/* Sidebar */}
      <div className="hidden w-64 flex-col bg-sidebar text-sidebar-foreground md:flex shrink-0 shadow-lg z-10">
        <div className="flex h-16 items-center px-6 border-b border-sidebar-border bg-sidebar-primary/10">
          <ShieldCheck className="mr-2 h-6 w-6 text-sidebar-primary-foreground" />
          <span className="font-bold tracking-tight text-white">AMS Portal</span>
        </div>
        
        <div className="flex-1 overflow-y-auto py-4">
          <div className="px-4 mb-4">
            <p className="text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider">
              {user.role === "admin" ? "Administration" : "Interviewer"}
            </p>
          </div>
          <nav className="space-y-1 px-3">
            {links.map((link) => {
              const isActive = location.startsWith(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white"
                  )}
                >
                  <link.icon className="h-4 w-4" />
                  {link.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="border-t border-sidebar-border p-4 bg-sidebar-primary/5">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-8 w-8 rounded-full bg-sidebar-primary flex items-center justify-center text-white font-bold shrink-0">
              {user.name.charAt(0)}
            </div>
            <div className="overflow-hidden">
              <p className="truncate text-sm font-medium text-white">{user.name}</p>
              <p className="truncate text-xs text-sidebar-foreground/60">{user.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Mobile Header */}
        <header className="flex h-16 items-center justify-between border-b bg-card px-6 md:hidden">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <span className="font-bold text-foreground">AMS</span>
          </div>
          <button onClick={handleLogout} className="text-sm font-medium text-muted-foreground">
            Logout
          </button>
        </header>

        {/* Top bar for desktop */}
        <header className="hidden h-16 items-center justify-between border-b bg-card px-8 md:flex shrink-0">
          <div className="flex items-center text-sm text-muted-foreground">
            <Building className="mr-2 h-4 w-4" />
            College of Nursing and Midwifery, Tanoso
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm">
              <span className="text-muted-foreground">Academic Year:</span>{" "}
              <span className="font-medium text-foreground">2026/2027</span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-6xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
