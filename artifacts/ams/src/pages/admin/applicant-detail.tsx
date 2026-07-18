import * as React from "react"
import { useRoute, useLocation } from "wouter"
import { 
  useGetApplicant, 
  useUpdateApplicantStatus, 
  useGetAllScoresForApplicant,
  getGetApplicantQueryKey
} from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, User, Phone, MapPin, Briefcase, GraduationCap, Calendar, Award } from "lucide-react"

export default function ApplicantDetailPage() {
  const [, params] = useRoute("/admin/applicants/:id")
  const [, setLocation] = useLocation()
  const id = Number(params?.id)
  
  const queryClient = useQueryClient()
  const { data: applicant, isLoading } = useGetApplicant(id, {
    query: { enabled: !!id }
  })
  
  const { data: scoreSummary } = useGetAllScoresForApplicant(id, {
    query: { enabled: !!id }
  })

  const updateStatus = useUpdateApplicantStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetApplicantQueryKey(id) })
      }
    }
  })

  if (isLoading) return <div className="p-8 flex justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div></div>
  if (!applicant) return <div className="p-8 text-center">Applicant not found</div>

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
    "Application Submitted": "outline",
    "Under Review": "warning",
    "Invited for Interview": "success",
    "Interview Completed": "default",
    "Shortlisted": "primary" as any,
    "Verified": "success",
    "Temporary Admission": "success",
    "Not Selected": "destructive",
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{applicant.surname}, {applicant.firstName}</h1>
          <p className="text-muted-foreground mt-1">MOH PIN: <span className="font-mono">{applicant.mohPin}</span> | Serial: <span className="font-mono">{applicant.serialNumber}</span></p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <Select 
            value={applicant.status} 
            onValueChange={(val: any) => updateStatus.mutate({ id, data: { status: val } })}
            disabled={updateStatus.isPending}
          >
            <SelectTrigger className="w-[200px] font-medium bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Application Submitted">Application Submitted</SelectItem>
              <SelectItem value="Under Review">Under Review</SelectItem>
              <SelectItem value="Invited for Interview">Invited for Interview</SelectItem>
              <SelectItem value="Interview Completed">Interview Completed</SelectItem>
              <SelectItem value="Shortlisted">Shortlisted</SelectItem>
              <SelectItem value="Verified">Verified</SelectItem>
              <SelectItem value="Temporary Admission">Temporary Admission</SelectItem>
              <SelectItem value="Not Selected">Not Selected</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Personal Details */}
        <Card className="md:col-span-2 border-border/50 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Applicant Profile
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-y-6 gap-x-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">Full Name</p>
                <p className="font-medium">{applicant.surname}, {applicant.firstName} {applicant.otherNames}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">Gender</p>
                <p className="font-medium">{applicant.gender}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1"><Phone className="h-3.5 w-3.5"/> Contact</p>
                <p className="font-medium">{applicant.phoneNumber || "N/A"}</p>
                <p className="text-sm text-muted-foreground">{applicant.email || "No email"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1"><MapPin className="h-3.5 w-3.5"/> Location</p>
                <p className="font-medium">{applicant.region || "N/A"}</p>
                <p className="text-sm text-muted-foreground">{applicant.district || "N/A"}</p>
              </div>
            </div>
            
            <div className="mt-8 pt-6 border-t border-border">
              <h3 className="font-semibold text-lg mb-4 flex items-center gap-2"><GraduationCap className="h-5 w-5 text-primary" /> Programme & Schedule</h3>
              <div className="grid grid-cols-2 gap-6">
                <div className="bg-primary/5 rounded-lg p-4 border border-primary/10">
                  <p className="text-sm text-primary font-semibold mb-1 uppercase tracking-wider">Applied For</p>
                  <p className="text-lg font-bold">{applicant.programme}</p>
                </div>
                <div className="bg-muted/30 rounded-lg p-4 border">
                  <p className="text-sm text-muted-foreground font-semibold mb-1 uppercase tracking-wider flex items-center gap-1"><Calendar className="h-4 w-4"/> Interview Schedule</p>
                  {applicant.interviewDate ? (
                    <>
                      <p className="font-medium">{applicant.interviewDate}</p>
                      <p className="text-sm text-muted-foreground mt-1">Group: {applicant.interviewGroup}</p>
                    </>
                  ) : (
                    <p className="text-muted-foreground italic">Not scheduled yet</p>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Scoring Sidebar */}
        <div className="space-y-6">
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="bg-muted/20 border-b pb-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Award className="h-5 w-5 text-primary" />
                Assessment Scores
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="p-4 border-b">
                <p className="text-sm font-medium text-muted-foreground mb-1">Aptitude Test</p>
                <div className="text-3xl font-bold">
                  {applicant.aptitudeScore !== undefined && applicant.aptitudeScore !== null 
                    ? `${applicant.aptitudeScore} / 50` 
                    : <span className="text-muted-foreground text-xl italic">Not taken</span>}
                </div>
              </div>
              
              <div className="p-4 bg-primary/5">
                <p className="text-sm font-medium text-primary mb-3 uppercase tracking-wider">Interview Panel</p>
                {scoreSummary && scoreSummary.scores.length > 0 ? (
                  <div className="space-y-3">
                    {scoreSummary.scores.map((score, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-background p-2 rounded border shadow-sm">
                        <span className="font-medium text-sm">Panel {score.interviewerRole.split('_')[1]?.toUpperCase() || score.interviewerRole}</span>
                        <Badge variant={score.total > 0 ? "secondary" : "outline"} className="font-mono">
                          {score.total > 0 ? `${score.total} / 50` : "Pending"}
                        </Badge>
                      </div>
                    ))}
                    <div className="pt-3 mt-3 border-t border-primary/20 flex justify-between items-center">
                      <span className="font-bold">Average</span>
                      <span className="text-xl font-bold text-primary">{scoreSummary.averageTotal?.toFixed(1) || "-"} / 50</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No interview scores recorded yet.</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm bg-muted/10">
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground text-center">
                Final Score combines Aptitude Test (50%) and Average Interview Score (50%).
              </p>
              <div className="mt-4 p-4 bg-background border rounded-lg text-center shadow-sm">
                <p className="text-sm font-semibold uppercase tracking-wider mb-1">Final Total</p>
                <p className="text-4xl font-black text-foreground">
                  {applicant.aptitudeScore !== null && scoreSummary?.averageTotal !== null && scoreSummary?.averageTotal !== undefined
                    ? (applicant.aptitudeScore! + scoreSummary.averageTotal).toFixed(1)
                    : "-"} <span className="text-lg text-muted-foreground font-normal">/ 100</span>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
