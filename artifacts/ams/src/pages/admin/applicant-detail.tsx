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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  ArrowLeft, User, Phone, MapPin, GraduationCap, Calendar, Award,
  BookOpen, HeartPulse, Home, Shield, Users,
} from "lucide-react"

type WaecRow = { course: string; subject: string; grade: string; indexNumber: string; examDate: string }

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-0.5">{label}</p>
      <p className="text-sm font-medium">{value || <span className="text-muted-foreground italic">—</span>}</p>
    </div>
  )
}

export default function ApplicantDetailPage() {
  const [, params] = useRoute("/admin/applicants/:id")
  const [, setLocation] = useLocation()
  const id = Number(params?.id)
  
  const queryClient = useQueryClient()
  const { data: applicant, isLoading } = useGetApplicant(id, { query: { enabled: !!id } })
  const { data: scoreSummary }          = useGetAllScoresForApplicant(id, { query: { enabled: !!id } })
  const updateStatus = useUpdateApplicantStatus({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetApplicantQueryKey(id) }) }
  })

  if (isLoading) return (
    <div className="p-8 flex justify-center">
      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  )
  if (!applicant) return <div className="p-8 text-center">Applicant not found</div>

  const waecRows: WaecRow[] = (() => {
    try { return (applicant as any).waecResults ? JSON.parse((applicant as any).waecResults) : [] }
    catch { return [] }
  })()

  const gradeColor = (g: string) => {
    if (!g) return ""
    const n = g.toUpperCase()
    if (["A1","B2","B3"].includes(n)) return "text-green-700 dark:text-green-400 font-bold"
    if (["C4","C5","C6"].includes(n)) return "text-yellow-700 dark:text-yellow-400 font-semibold"
    return "text-destructive font-semibold"
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight truncate">{applicant.surname}, {applicant.firstName} {(applicant as any).otherNames || ""}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            MOH PIN: <span className="font-mono">{applicant.mohPin}</span>
            {" · "}Serial: <span className="font-mono">{applicant.serialNumber}</span>
            {(applicant as any).ghanaCard && <>{" · "}Ghana Card: <span className="font-mono">{(applicant as any).ghanaCard}</span></>}
          </p>
        </div>
        <Select
          value={applicant.status}
          onValueChange={(val: any) => updateStatus.mutate({ id, data: { status: val } })}
          disabled={updateStatus.isPending}
        >
          <SelectTrigger className="w-[200px] font-medium bg-background shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["Application Submitted","Under Review","Invited for Interview","Interview Completed","Shortlisted","Verified","Temporary Admission","Not Selected"].map(s => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ── Left/Main column ── */}
        <div className="lg:col-span-2 space-y-6">

          {/* Personal Details */}
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4 text-primary" /> Personal Details
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
              <Field label="Surname"     value={applicant.surname} />
              <Field label="First Name"  value={applicant.firstName} />
              <Field label="Other Names" value={(applicant as any).otherNames} />
              <Field label="Gender"      value={applicant.gender} />
              <Field label="Date of Birth"  value={(applicant as any).dateOfBirth} />
              <Field label="Birth Place"    value={(applicant as any).birthPlace} />
              <Field label="Nationality"    value={(applicant as any).nationality} />
              <Field label="Languages"      value={(applicant as any).languages} />
              <Field label="Medical / Disability" value={(applicant as any).medicalCondition} />
            </CardContent>
          </Card>

          {/* Contact & Address */}
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Phone className="h-4 w-4 text-primary" /> Contact & Address
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
              <Field label="Phone"           value={(applicant as any).phoneNumber} />
              <Field label="Email"           value={(applicant as any).email} />
              <Field label="Digital Address" value={(applicant as any).digitalAddress} />
              <div className="col-span-2 sm:col-span-3">
                <Field label="Residential Address" value={(applicant as any).residentialAddress} />
              </div>
              <Field label="City / Town" value={(applicant as any).city} />
              <Field label="Region"      value={(applicant as any).region} />
              <Field label="District"    value={(applicant as any).district} />
            </CardContent>
          </Card>

          {/* Guardian */}
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-primary" /> Parent / Guardian
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-x-6 gap-y-4">
              <Field label="Full Name"      value={(applicant as any).guardianName} />
              <Field label="Contact Number" value={(applicant as any).guardianPhone} />
            </CardContent>
          </Card>

          {/* Academic / Programme */}
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <GraduationCap className="h-4 w-4 text-primary" /> Academic Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4">
                <Field label="Programme"        value={applicant.programme} />
                <Field label="Application Type" value={(applicant as any).applicationType} />
                <Field label="Aggregate Grade"  value={(applicant as any).aggregateGrade} />
              </div>

              {/* Interview schedule */}
              <div className="pt-2 border-t grid grid-cols-2 gap-x-6 gap-y-4">
                <Field label="Interview Date"  value={applicant.interviewDate || "Not scheduled"} />
                <Field label="Interview Group" value={applicant.interviewGroup} />
              </div>

              {/* WAEC results table */}
              {waecRows.length > 0 && (
                <div className="pt-2 border-t">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">WAEC Results</p>
                  <div className="rounded-md border overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium text-muted-foreground">Course Type</th>
                          <th className="text-left px-3 py-2 font-medium text-muted-foreground">Subject</th>
                          <th className="text-center px-3 py-2 font-medium text-muted-foreground">Grade</th>
                          <th className="text-left px-3 py-2 font-medium text-muted-foreground">Index No.</th>
                          <th className="text-left px-3 py-2 font-medium text-muted-foreground">Exam Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {waecRows.map((r, i) => (
                          <tr key={i} className="border-t even:bg-muted/20">
                            <td className="px-3 py-2 text-muted-foreground">{r.course}</td>
                            <td className="px-3 py-2 font-medium">{r.subject}</td>
                            <td className={`px-3 py-2 text-center font-mono ${gradeColor(r.grade)}`}>{r.grade}</td>
                            <td className="px-3 py-2 font-mono text-muted-foreground">{r.indexNumber}</td>
                            <td className="px-3 py-2 text-muted-foreground">{r.examDate}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ── Right sidebar — scores ── */}
        <div className="space-y-6">
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="bg-muted/20 border-b pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="h-4 w-4 text-primary" /> Assessment Scores
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="p-4 border-b">
                <p className="text-sm font-medium text-muted-foreground mb-1">Aptitude Test</p>
                <div className="text-3xl font-bold">
                  {(applicant as any).aptitudeScore !== undefined && (applicant as any).aptitudeScore !== null
                    ? `${(applicant as any).aptitudeScore} / 50`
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
                      <span className="text-xl font-bold text-primary">{scoreSummary.averageTotal?.toFixed(1) || "—"} / 50</span>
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
                <p className="text-4xl font-black">
                  {(applicant as any).aptitudeScore !== null && scoreSummary?.averageTotal !== null && scoreSummary?.averageTotal !== undefined
                    ? ((applicant as any).aptitudeScore! + scoreSummary.averageTotal).toFixed(1)
                    : "—"}{" "}
                  <span className="text-lg text-muted-foreground font-normal">/ 100</span>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
