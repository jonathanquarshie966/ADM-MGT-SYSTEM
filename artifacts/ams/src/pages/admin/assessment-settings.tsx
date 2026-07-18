import * as React from "react"
import { useGetAptitudeSettings, useUpdateAptitudeSettings } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { BookOpen, CalendarDays, Loader2, Save } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

export default function AssessmentSettingsPage() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const { data: settings, isLoading } = useGetAptitudeSettings()

  const [form, setForm] = React.useState({
    aptitudeTestDate: "",
    aptitudeTestTime: "",
    aptitudeTestVenue: "",
    aptitudeTestReportingTime: "",
    aptitudeTestInstructions: "",
    interviewReportingTime: "",
    interviewInstructions: "",
  })

  React.useEffect(() => {
    if (settings) {
      setForm({
        aptitudeTestDate:          settings.aptitudeTestDate          ?? "",
        aptitudeTestTime:          settings.aptitudeTestTime          ?? "",
        aptitudeTestVenue:         settings.aptitudeTestVenue         ?? "",
        aptitudeTestReportingTime: settings.aptitudeTestReportingTime ?? "",
        aptitudeTestInstructions:  settings.aptitudeTestInstructions  ?? "",
        interviewReportingTime:    settings.interviewReportingTime    ?? "",
        interviewInstructions:     settings.interviewInstructions     ?? "",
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
        <p className="text-muted-foreground mt-1">Set the aptitude test and interview details shown to applicants on their portal.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">

        {/* Aptitude Test */}
        <Card className="shadow-sm">
          <CardHeader className="bg-amber-50 border-b border-amber-100">
            <CardTitle className="flex items-center gap-2 text-amber-900">
              <BookOpen className="h-5 w-5" /> Aptitude Test
            </CardTitle>
            <CardDescription className="text-amber-700">Details shown to applicants in the portal aptitude test section.</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input
                  placeholder="e.g. 20th July 2026"
                  value={form.aptitudeTestDate}
                  onChange={e => setForm(f => ({ ...f, aptitudeTestDate: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Time</Label>
                <Input
                  placeholder="e.g. 5:00 PM"
                  value={form.aptitudeTestTime}
                  onChange={e => setForm(f => ({ ...f, aptitudeTestTime: e.target.value }))}
                />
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
                <Label>Reporting Time</Label>
                <Input
                  placeholder="e.g. 4:30 PM"
                  value={form.aptitudeTestReportingTime}
                  onChange={e => setForm(f => ({ ...f, aptitudeTestReportingTime: e.target.value }))}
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

        {/* Interview */}
        <Card className="shadow-sm">
          <CardHeader className="bg-primary/5 border-b">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" /> Interview
            </CardTitle>
            <CardDescription>Reporting time and instructions for the interview. Date and venue come from the applicant's assigned schedule.</CardDescription>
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
