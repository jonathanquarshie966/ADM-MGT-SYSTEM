import * as React from "react"
import { useGetAptitudeSettings, useUpdateAptitudeSettings } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { BookOpen, CalendarDays, Loader2, Save } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

/** "YYYY-MM-DD" → "Monday, 28 July 2026" */
function fmtDate(iso?: string | null) {
  if (!iso) return null
  const d = new Date(iso + "T00:00:00")
  if (isNaN(d.getTime())) return null
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
}

/** Returns YYYY-MM-DD for the day before an ISO date string (local arithmetic, no UTC shift). */
function dayBefore(iso: string) {
  if (!iso) return ""
  const parts = iso.split("-").map(Number)
  if (parts.length !== 3) return ""
  const [y, m, d] = parts
  const prev = new Date(y, m - 1, d - 1)
  const yy = prev.getFullYear()
  const mm = String(prev.getMonth() + 1).padStart(2, "0")
  const dd = String(prev.getDate()).padStart(2, "0")
  return `${yy}-${mm}-${dd}`
}

export default function AssessmentSettingsPage() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const { data: settings, isLoading } = useGetAptitudeSettings()

  const [form, setForm] = React.useState({
    interviewDate: "",
    aptitudeTestTime: "",
    aptitudeTestVenue: "",
    aptitudeTestInstructions: "",
    interviewReportingTime: "",
    interviewInstructions: "",
  })

  React.useEffect(() => {
    if (settings) {
      setForm({
        interviewDate:            settings.interviewDate            ?? "",
        aptitudeTestTime:         settings.aptitudeTestTime         ?? "",
        aptitudeTestVenue:        settings.aptitudeTestVenue        ?? "",
        aptitudeTestInstructions: settings.aptitudeTestInstructions ?? "",
        interviewReportingTime:   settings.interviewReportingTime   ?? "",
        interviewInstructions:    settings.interviewInstructions    ?? "",
      })
    }
  }, [settings])

  const update = useUpdateAptitudeSettings({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries()
        toast({ title: "Settings saved — visible to applicants immediately" })
      },
      onError: () => toast({ variant: "destructive", title: "Failed to save settings" }),
    },
  })

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    update.mutate({ data: form })
  }

  const derivedTestDate = form.interviewDate ? dayBefore(form.interviewDate) : null

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Assessment Schedule Settings</h1>
        <p className="text-muted-foreground mt-1">Set the interview date and test details shown to applicants on their portal.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">

        {/* Interview Date — drives everything */}
        <Card className="shadow-sm border-primary/30">
          <CardHeader className="bg-primary/5 border-b">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" /> Interview Date
            </CardTitle>
            <CardDescription>Set this once — the aptitude test date is automatically the day before.</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label>Interview Date</Label>
              <Input
                type="date"
                value={form.interviewDate}
                onChange={e => setForm(f => ({ ...f, interviewDate: e.target.value }))}
              />
            </div>

            {/* Auto-derived aptitude test date preview */}
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-start gap-2">
              <BookOpen className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
              <div>
                <span className="font-semibold">Aptitude Test will be automatically set to: </span>
                {derivedTestDate
                  ? <span className="font-bold">{fmtDate(derivedTestDate)}</span>
                  : <span className="italic text-amber-600">set an interview date above</span>
                }
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Aptitude Test details */}
        <Card className="shadow-sm">
          <CardHeader className="bg-amber-50 border-b border-amber-100">
            <CardTitle className="flex items-center gap-2 text-amber-900">
              <BookOpen className="h-5 w-5" /> Aptitude Test Details
            </CardTitle>
            <CardDescription className="text-amber-700">Venue, time, and instructions shown to applicants. Reporting time is fixed at 2:00 PM.</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Test Start Time</Label>
                <Input
                  placeholder="e.g. 3:00 PM"
                  value={form.aptitudeTestTime}
                  onChange={e => setForm(f => ({ ...f, aptitudeTestTime: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Reporting Time</Label>
                <Input value="2:00 PM" disabled className="bg-muted text-muted-foreground cursor-not-allowed" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Venue</Label>
                <Input
                  placeholder="e.g. College Main Auditorium"
                  value={form.aptitudeTestVenue}
                  onChange={e => setForm(f => ({ ...f, aptitudeTestVenue: e.target.value }))}
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Instructions for Applicants</Label>
                <textarea
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-h-[100px] resize-y"
                  placeholder="e.g. Bring your MOH PIN card. No mobile phones allowed in the hall..."
                  value={form.aptitudeTestInstructions}
                  onChange={e => setForm(f => ({ ...f, aptitudeTestInstructions: e.target.value }))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Interview details */}
        <Card className="shadow-sm">
          <CardHeader className="bg-primary/5 border-b">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" /> Interview Details
            </CardTitle>
            <CardDescription>Reporting time and instructions for the interview day.</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label>Reporting Time</Label>
              <Input
                placeholder="e.g. 7:30 AM"
                value={form.interviewReportingTime}
                onChange={e => setForm(f => ({ ...f, interviewReportingTime: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Instructions for Applicants</Label>
              <textarea
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-h-[100px] resize-y"
                placeholder="e.g. Dress code is strictly formal. Bring your original certificates and national ID..."
                value={form.interviewInstructions}
                onChange={e => setForm(f => ({ ...f, interviewInstructions: e.target.value }))}
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" className="w-full h-11 text-base" disabled={update.isPending}>
          {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4 mr-2" /> Save Settings</>}
        </Button>
      </form>
    </div>
  )
}
