import * as React from "react"
import { useAuth } from "@/hooks/use-auth"
import {
  useGetMyApplicantProfile,
  useGetAptitudeSettings,
  useGetMyAccommodationRequest,
  useCreateAccommodationRequest,
  useCancelAccommodationRequest,
} from "@workspace/api-client-react/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  CalendarDays, MapPin, Clock, BookOpen, Loader2,
  LogOut, BedDouble, CheckCircle2, XCircle, AlertCircle, Info,
} from "lucide-react"
import { useLocation } from "wouter"
import { useToast } from "@/hooks/use-toast"

const STATUS_COLORS: Record<string, string> = {
  "Application Submitted":  "bg-blue-100 text-blue-800 border-blue-200",
  "Under Review":           "bg-amber-100 text-amber-800 border-amber-200",
  "Invited for Interview":  "bg-emerald-100 text-emerald-800 border-emerald-200",
  "Interview Completed":    "bg-purple-100 text-purple-800 border-purple-200",
  "Shortlisted":            "bg-indigo-100 text-indigo-800 border-indigo-200",
  "Verified":               "bg-green-100 text-green-800 border-green-200",
  "Temporary Admission":    "bg-teal-100 text-teal-800 border-teal-200",
  "Not Selected":           "bg-red-100 text-red-800 border-red-200",
}

const ALLOC_BADGE: Record<string, { label: string; cls: string }> = {
  pending:   { label: "Pending Review",  cls: "bg-amber-100 text-amber-800 border-amber-200" },
  approved:  { label: "Approved",        cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  allocated: { label: "Room Allocated",  cls: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  declined:  { label: "Not Available",   cls: "bg-red-100 text-red-800 border-red-200" },
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between items-start gap-4 py-2 border-b last:border-0">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className="text-sm font-medium text-right">{value || <span className="italic text-muted-foreground">TBA</span>}</span>
    </div>
  )
}

export default function ApplicantPortal() {
  const { user, logout } = useAuth()
  const [, setLocation] = useLocation()
  const { toast } = useToast()

  const { data: profile, isLoading: profileLoading } = useGetMyApplicantProfile({
    query: { enabled: user?.role === "applicant" },
  })
  const { data: settings } = useGetAptitudeSettings({
    query: { enabled: user?.role === "applicant" },
  })
  const { data: accommodationReq, refetch: refetchAccomm } = useGetMyAccommodationRequest({
    query: { enabled: user?.role === "applicant" },
  })

  const [wantsAccomm, setWantsAccomm] = React.useState(false)
  const [accommForm, setAccommForm] = React.useState({ district: "", arrivalDate: "", specialRequirements: "" })

  // Pre-fill form if request exists
  React.useEffect(() => {
    if (accommodationReq) {
      setWantsAccomm(true)
      setAccommForm({
        district: accommodationReq.district ?? "",
        arrivalDate: accommodationReq.arrivalDate ?? "",
        specialRequirements: accommodationReq.specialRequirements ?? "",
      })
    }
  }, [accommodationReq])

  const createAccomm = useCreateAccommodationRequest({
    mutation: {
      onSuccess: () => {
        refetchAccomm()
        toast({ title: "Accommodation request submitted successfully" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error }),
    },
  })

  const cancelAccomm = useCancelAccommodationRequest({
    mutation: {
      onSuccess: () => {
        refetchAccomm()
        setWantsAccomm(false)
        setAccommForm({ district: "", arrivalDate: "", specialRequirements: "" })
        toast({ title: "Accommodation request cancelled" })
      },
    },
  })

  const handleLogout = () => { logout(); setLocation("/login") }

  const handleAccommSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    createAccomm.mutate({ data: accommForm })
  }

  const isLoading = profileLoading

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-primary/5 to-accent/20 py-8 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="CNM Logo" className="h-10 w-10 rounded-full object-cover shadow-sm" />
            <div>
              <p className="font-bold text-foreground leading-tight">CNM Tanoso</p>
              <p className="text-xs text-muted-foreground">Applicant Portal</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout} className="flex items-center gap-2">
            <LogOut className="h-4 w-4" /> Sign Out
          </Button>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}

        {!isLoading && !profile && (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              Your applicant profile could not be found. Please contact the admissions office.
            </CardContent>
          </Card>
        )}

        {profile && (
          <>
            {/* ── Application Info ── */}
            <Card className="shadow-md overflow-hidden">
              <CardHeader className="bg-primary text-primary-foreground p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-xl">{profile.surname}, {profile.firstName}</CardTitle>
                    <p className="text-primary-foreground/80 text-sm mt-1 font-mono">{profile.mohPin}</p>
                  </div>
                  <span className={`shrink-0 px-3 py-1 rounded-full border text-xs font-semibold ${STATUS_COLORS[profile.status] ?? "bg-gray-100 text-gray-800"}`}>
                    {profile.status}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-0">
                <InfoRow label="Programme Applied For" value={profile.programme} />
                <InfoRow label="Gender" value={profile.gender} />
                {profile.region && <InfoRow label="Region" value={profile.region} />}
              </CardContent>
            </Card>

            {/* ── Aptitude Test ── */}
            <Card className="shadow-sm overflow-hidden">
              <CardHeader className="bg-amber-50 border-b border-amber-100 p-4 flex flex-row items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-amber-500 flex items-center justify-center text-white shrink-0">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base text-amber-900">Aptitude Test</CardTitle>
                  <p className="text-xs text-amber-700 mt-0.5">Written assessment — separate from your interview</p>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-0">
                <InfoRow label="Date"           value={settings?.aptitudeTestDate} />
                <InfoRow label="Time"           value={settings?.aptitudeTestTime} />
                <InfoRow label="Venue"          value={settings?.aptitudeTestVenue} />
                <InfoRow label="Reporting Time" value={settings?.aptitudeTestReportingTime} />
                {settings?.aptitudeTestInstructions && (
                  <div className="mt-4 bg-amber-50 border border-amber-100 rounded-lg p-3 text-sm text-amber-900">
                    <p className="font-semibold mb-1 flex items-center gap-1"><Info className="h-3.5 w-3.5" /> Instructions</p>
                    <p className="whitespace-pre-wrap">{settings.aptitudeTestInstructions}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ── Interview ── */}
            <Card className="shadow-sm overflow-hidden">
              <CardHeader className="bg-primary/5 border-b p-4 flex flex-row items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground shrink-0">
                  <CalendarDays className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base">Interview</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">Scheduled the morning after your aptitude test</p>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-0">
                <InfoRow label="Date"           value={profile.interviewDate} />
                <InfoRow label="Group"          value={profile.interviewGroup} />
                <InfoRow label="Venue"          value="College of Nursing and Midwifery, Tanoso" />
                <InfoRow label="Reporting Time" value={settings?.interviewReportingTime} />
                {settings?.interviewInstructions && (
                  <div className="mt-4 bg-primary/5 border border-primary/10 rounded-lg p-3 text-sm">
                    <p className="font-semibold mb-1 flex items-center gap-2"><Info className="h-3.5 w-3.5 text-primary" /> Instructions</p>
                    <p className="whitespace-pre-wrap text-muted-foreground">{settings.interviewInstructions}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ── Accommodation ── */}
            <Card className="shadow-sm overflow-hidden">
              <CardHeader className="bg-indigo-50 border-b border-indigo-100 p-4 flex flex-row items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-indigo-600 flex items-center justify-center text-white shrink-0">
                  <BedDouble className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base text-indigo-900">Accommodation</CardTitle>
                  <p className="text-xs text-indigo-700 mt-0.5">Overnight stay between aptitude test and interview</p>
                </div>
              </CardHeader>
              <CardContent className="p-5">

                {/* Existing allocation info */}
                {accommodationReq?.allocationStatus === "allocated" && (
                  <div className="mb-4 bg-indigo-50 border border-indigo-200 rounded-lg p-4 text-sm space-y-2">
                    <p className="font-semibold text-indigo-900 flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-indigo-600" /> Room Allocated</p>
                    {accommodationReq.hostelName && <InfoRow label="Hostel"  value={accommodationReq.hostelName} />}
                    {accommodationReq.block      && <InfoRow label="Block"   value={accommodationReq.block} />}
                    {accommodationReq.roomNumber && <InfoRow label="Room"    value={accommodationReq.roomNumber} />}
                    {accommodationReq.bedNumber  && <InfoRow label="Bed"     value={accommodationReq.bedNumber} />}
                  </div>
                )}

                {/* Status badge if request exists but not yet allocated */}
                {accommodationReq && accommodationReq.allocationStatus !== "allocated" && (
                  <div className={`mb-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border ${ALLOC_BADGE[accommodationReq.allocationStatus]?.cls}`}>
                    {accommodationReq.allocationStatus === "approved" && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {accommodationReq.allocationStatus === "declined" && <XCircle className="h-3.5 w-3.5" />}
                    {accommodationReq.allocationStatus === "pending"  && <AlertCircle className="h-3.5 w-3.5" />}
                    {ALLOC_BADGE[accommodationReq.allocationStatus]?.label}
                  </div>
                )}

                {/* Request toggle */}
                {!accommodationReq && (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      Since your aptitude test is in the evening and interview is the following morning, the college can arrange overnight accommodation for applicants travelling from distant locations.
                    </p>
                    <label className="flex items-start gap-3 cursor-pointer group">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-input text-primary cursor-pointer"
                        checked={wantsAccomm}
                        onChange={e => setWantsAccomm(e.target.checked)}
                      />
                      <span className="text-sm font-medium group-hover:text-primary transition-colors">
                        Yes, I require accommodation for the night before my interview
                      </span>
                    </label>
                  </div>
                )}

                {/* Request form */}
                {(wantsAccomm && !accommodationReq) && (
                  <form onSubmit={handleAccommSubmit} className="mt-4 space-y-4 border-t pt-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="col-span-2 space-y-1.5">
                        <Label>District</Label>
                        <Input placeholder="Your home district" value={accommForm.district} onChange={e => setAccommForm(f => ({ ...f, district: e.target.value }))} />
                      </div>
                      <div className="col-span-2 space-y-1.5">
                        <Label>Expected Arrival Date</Label>
                        <Input type="date" value={accommForm.arrivalDate} onChange={e => setAccommForm(f => ({ ...f, arrivalDate: e.target.value }))} />
                      </div>
                      <div className="col-span-2 space-y-1.5">
                        <Label>Special Requirements <span className="text-muted-foreground text-xs">(optional)</span></Label>
                        <textarea
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-h-[80px] resize-y"
                          placeholder="e.g. disability support, dietary needs..."
                          value={accommForm.specialRequirements}
                          onChange={e => setAccommForm(f => ({ ...f, specialRequirements: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" className="flex-1" disabled={createAccomm.isPending}>
                        {createAccomm.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Accommodation Request"}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setWantsAccomm(false)}>Cancel</Button>
                    </div>
                  </form>
                )}

                {/* Cancel existing request */}
                {accommodationReq && accommodationReq.allocationStatus === "pending" && (
                  <div className="mt-4 border-t pt-4">
                    <p className="text-xs text-muted-foreground mb-3">Your request details: District — {accommodationReq.district || "N/A"} · Arrival — {accommodationReq.arrivalDate || "N/A"}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive border-destructive/30 hover:bg-destructive/5"
                      onClick={() => { if (confirm("Cancel your accommodation request?")) cancelAccomm.mutate() }}
                      disabled={cancelAccomm.isPending}
                    >
                      Cancel Request
                    </Button>
                  </div>
                )}

              </CardContent>
            </Card>

            {/* ── General Instructions ── */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-5">
              <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
                <Info className="h-4 w-4" /> Important Instructions
              </h3>
              <ul className="list-disc list-inside space-y-1.5 text-sm text-blue-800 ml-2">
                <li>Arrive at the venue at least 30 minutes before the scheduled time.</li>
                <li>Bring your MOH PIN, Serial Number, valid national ID, and original certificates.</li>
                <li>Dress code is strictly formal and professional.</li>
                <li>Mobile phones must be switched off during the aptitude test.</li>
                <li>Ensure you have a printed copy of this portal page on the day.</li>
              </ul>
            </div>
          </>
        )}

      </div>
    </div>
  )
}
