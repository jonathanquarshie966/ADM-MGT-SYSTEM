import { useAuth } from "@/hooks/use-auth"
import { useGetMyApplicantProfile } from "@workspace/api-client-react/api"
import { Card, CardContent } from "@/components/ui/card"
import { CalendarDays, MapPin, Clock, BookOpen, Loader2 } from "lucide-react"
import { useLocation } from "wouter"

const STATUS_COLORS: Record<string, string> = {
  "Application Submitted": "bg-blue-100 text-blue-800 border-blue-200",
  "Under Review": "bg-amber-100 text-amber-800 border-amber-200",
  "Invited for Interview": "bg-emerald-100 text-emerald-800 border-emerald-200",
  "Interview Completed": "bg-purple-100 text-purple-800 border-purple-200",
  "Shortlisted": "bg-indigo-100 text-indigo-800 border-indigo-200",
  "Verified": "bg-green-100 text-green-800 border-green-200",
  "Temporary Admission": "bg-teal-100 text-teal-800 border-teal-200",
  "Not Selected": "bg-red-100 text-red-800 border-red-200",
}

export default function ApplicantPortal() {
  const { user, logout } = useAuth()
  const [, setLocation] = useLocation()
  const { data: profile, isLoading } = useGetMyApplicantProfile({
    query: { enabled: user?.role === "applicant" },
  })

  const handleLogout = () => {
    logout()
    setLocation("/login")
  }

  return (
    <div className="min-h-[100dvh] bg-accent/30 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">

        {/* Header */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-xl shadow-sm">
              {user?.name?.charAt(0) || "A"}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Welcome, {user?.name}</h1>
              <p className="text-muted-foreground text-sm">Applicant Portal</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-4 py-2 border rounded-md bg-card shadow-sm hover:bg-accent"
          >
            Sign Out
          </button>
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}

        {/* Profile not found */}
        {!isLoading && !profile && (
          <Card className="border-border/50 shadow-md">
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">Your applicant profile could not be found. Please contact the admissions office.</p>
            </CardContent>
          </Card>
        )}

        {/* Main Status Card */}
        {profile && (
          <>
            <Card className="border-border/50 shadow-md overflow-hidden">
              <div className="bg-primary/5 p-6 border-b border-border/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Application Status</h2>
                  <p className="text-sm text-muted-foreground mt-1">Current standing in the admissions cycle</p>
                </div>
                <div className={`px-4 py-2 rounded-full border text-sm font-semibold tracking-wide ${STATUS_COLORS[profile.status] ?? "bg-gray-100 text-gray-800"}`}>
                  {profile.status}
                </div>
              </div>

              <CardContent className="p-0">
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x border-border/50">

                  {/* Interview Details */}
                  <div className="p-6 space-y-6">
                    <h3 className="font-semibold text-foreground flex items-center gap-2">
                      <CalendarDays className="h-5 w-5 text-primary" />
                      Interview Details
                    </h3>

                    {profile.interviewDate ? (
                      <div className="space-y-4">
                        <div className="flex gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <CalendarDays className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Date</p>
                            <p className="font-medium text-foreground">{profile.interviewDate}</p>
                          </div>
                        </div>

                        <div className="flex gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <Clock className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Group</p>
                            <p className="font-medium text-foreground">{profile.interviewGroup ?? "TBA"}</p>
                          </div>
                        </div>

                        <div className="flex gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <MapPin className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Venue</p>
                            <p className="font-medium text-foreground">College of Nursing and Midwifery, Tanoso</p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">Interview details will be communicated when available.</p>
                    )}
                  </div>

                  {/* Application Details */}
                  <div className="p-6 space-y-6 bg-card/50">
                    <h3 className="font-semibold text-foreground flex items-center gap-2">
                      <BookOpen className="h-5 w-5 text-primary" />
                      Application Details
                    </h3>

                    <div className="space-y-4">
                      <div className="bg-background rounded-md p-3 border shadow-sm">
                        <p className="text-xs text-muted-foreground mb-1 uppercase font-medium tracking-wider">Programme</p>
                        <p className="font-semibold text-primary">{profile.programme}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-background rounded-md p-3 border shadow-sm">
                          <p className="text-xs text-muted-foreground mb-1 uppercase font-medium tracking-wider">MOH PIN</p>
                          <p className="font-mono text-sm">{profile.mohPin}</p>
                        </div>
                        {profile.region && (
                          <div className="bg-background rounded-md p-3 border shadow-sm">
                            <p className="text-xs text-muted-foreground mb-1 uppercase font-medium tracking-wider">Region</p>
                            <p className="font-mono text-sm">{profile.region}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                </div>
              </CardContent>
            </Card>

            {/* Instructions */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
              <h3 className="font-semibold text-blue-900 mb-2">Important Instructions</h3>
              <ul className="list-disc list-inside space-y-2 text-sm text-blue-800 ml-4">
                <li>Please arrive at least 30 minutes before your scheduled interview time.</li>
                <li>Bring your original certificates, birth certificate, and valid national ID.</li>
                <li>Dress code is strictly formal and professional.</li>
                <li>Ensure you have a printed copy of your application summary.</li>
              </ul>
            </div>
          </>
        )}

      </div>
    </div>
  )
}
