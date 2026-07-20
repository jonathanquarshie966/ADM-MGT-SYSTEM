import * as React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { BookOpen, CalendarDays, Pencil, Save, X, Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface ScheduleSettings {
  counsellingTime: string | null
  aptitudeReportingTime: string | null
  aptitudeTestTime: string | null
  aptitudeTestVenue: string | null
  aptitudeTestInstructions: string | null
  interviewReportingTime: string | null
  interviewVenue: string | null
  interviewInstructions: string | null
}

const DEFAULTS: ScheduleSettings = {
  counsellingTime:         "1:00 PM",
  aptitudeReportingTime:   "2:00 PM",
  aptitudeTestTime:        "",
  aptitudeTestVenue:       "College ICT Lab",
  aptitudeTestInstructions:"",
  interviewReportingTime:  "6:30 AM",
  interviewVenue:          "College of Nursing and Midwifery, Tanoso – Ahafo Region",
  interviewInstructions:   "",
}

function val(s: string | null | undefined, def: string) {
  return s && s.trim() ? s : def
}

export default function AssessmentSettingsPage() {
  const { toast } = useToast()
  const [settings, setSettings] = React.useState<ScheduleSettings>(DEFAULTS)
  const [form, setForm] = React.useState<ScheduleSettings>(DEFAULTS)
  const [editing, setEditing] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    fetch("/api/settings/aptitude", {
      headers: { Authorization: `Bearer ${localStorage.getItem("ams_token")}` },
    })
      .then(r => r.json())
      .then((data: ScheduleSettings) => {
        const merged = { ...DEFAULTS, ...Object.fromEntries(Object.entries(data).filter(([, v]) => v)) }
        setSettings(merged)
        setForm(merged)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/settings/aptitude", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("ams_token")}`,
        },
        body: JSON.stringify({
          counsellingTime:         form.counsellingTime,
          aptitudeReportingTime:   form.aptitudeReportingTime,
          aptitudeTestTime:        form.aptitudeTestTime,
          aptitudeTestVenue:       form.aptitudeTestVenue,
          aptitudeTestInstructions: form.aptitudeTestInstructions,
          interviewReportingTime:  form.interviewReportingTime,
          interviewVenue:          form.interviewVenue,
          interviewInstructions:   form.interviewInstructions,
        }),
      })
      if (!res.ok) throw new Error("Failed to save")
      const data: ScheduleSettings = await res.json()
      const merged = { ...DEFAULTS, ...Object.fromEntries(Object.entries(data).filter(([, v]) => v)) }
      setSettings(merged)
      setForm(merged)
      setEditing(false)
      toast({ title: "Settings saved" })
    } catch {
      toast({ variant: "destructive", title: "Failed to save settings" })
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm(settings)
    setEditing(false)
  }

  const f = (key: keyof ScheduleSettings) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [key]: e.target.value }))

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Assessment Schedule</h1>
          <p className="text-muted-foreground mt-1">
            Fixed times applied automatically to every interview day.
          </p>
        </div>
        {!editing ? (
          <Button variant="outline" className="flex items-center gap-2 shrink-0" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" /> Edit
          </Button>
        ) : (
          <div className="flex gap-2 shrink-0">
            <Button variant="ghost" className="flex items-center gap-2" onClick={handleCancel} disabled={saving}>
              <X className="h-4 w-4" /> Cancel
            </Button>
            <Button className="flex items-center gap-2" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
            </Button>
          </div>
        )}
      </div>

      {/* Per-day timeline */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            Daily Schedule (applied to every interview day)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-0">
          {/* Timeline */}
          <div className="relative pl-6">
            <div className="absolute left-2 top-3 bottom-3 w-0.5 bg-border" />

            {/* Counselling */}
            <div className="relative mb-6">
              <div className="absolute -left-4 top-1 h-3 w-3 rounded-full bg-amber-400 border-2 border-background" />
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                <span className="text-muted-foreground font-medium col-span-2 text-xs uppercase tracking-widest mb-1 flex items-center gap-1.5">
                  <BookOpen className="h-3 w-3 text-amber-500" /> Counselling
                </span>
                <span className="text-muted-foreground">Time</span>
                {editing ? (
                  <div className="space-y-1">
                    <Input className="h-7 text-sm" value={form.counsellingTime ?? ""} onChange={f("counsellingTime")} placeholder="e.g. 1:00 PM" />
                  </div>
                ) : (
                  <span className="font-medium">{val(settings.counsellingTime, "1:00 PM")}</span>
                )}
              </div>
            </div>

            {/* Aptitude Test */}
            <div className="relative mb-6">
              <div className="absolute -left-4 top-1 h-3 w-3 rounded-full bg-indigo-400 border-2 border-background" />
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
                <span className="text-muted-foreground font-medium col-span-2 text-xs uppercase tracking-widest mb-1">
                  Aptitude Test
                </span>
                <span className="text-muted-foreground">Reporting Time</span>
                {editing ? (
                  <Input className="h-7 text-sm" value={form.aptitudeReportingTime ?? ""} onChange={f("aptitudeReportingTime")} placeholder="e.g. 2:00 PM" />
                ) : (
                  <span className="font-medium">{val(settings.aptitudeReportingTime, "2:00 PM")}</span>
                )}
                <span className="text-muted-foreground">Start Time</span>
                {editing ? (
                  <Input className="h-7 text-sm" value={form.aptitudeTestTime ?? ""} onChange={f("aptitudeTestTime")} placeholder="e.g. 4:00 PM" />
                ) : (
                  <span className="font-medium">{val(settings.aptitudeTestTime, "—")}</span>
                )}
                <span className="text-muted-foreground">Venue</span>
                {editing ? (
                  <Input className="h-7 text-sm" value={form.aptitudeTestVenue ?? ""} onChange={f("aptitudeTestVenue")} placeholder="e.g. College ICT Lab" />
                ) : (
                  <span className="font-medium">{val(settings.aptitudeTestVenue, "College ICT Lab")}</span>
                )}
                {editing && (
                  <>
                    <span className="text-muted-foreground">Instructions</span>
                    <Input className="h-7 text-sm" value={form.aptitudeTestInstructions ?? ""} onChange={f("aptitudeTestInstructions")} placeholder="Optional instructions" />
                  </>
                )}
              </div>
            </div>

            {/* Interview */}
            <div className="relative">
              <div className="absolute -left-4 top-1 h-3 w-3 rounded-full bg-primary border-2 border-background" />
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
                <span className="text-muted-foreground font-medium col-span-2 text-xs uppercase tracking-widest mb-1 flex items-center gap-1.5">
                  <CalendarDays className="h-3 w-3 text-primary" /> Interview
                </span>
                <span className="text-muted-foreground">Reporting Time</span>
                {editing ? (
                  <Input className="h-7 text-sm" value={form.interviewReportingTime ?? ""} onChange={f("interviewReportingTime")} placeholder="e.g. 6:30 AM" />
                ) : (
                  <span className="font-medium">{val(settings.interviewReportingTime, "6:30 AM")}</span>
                )}
                <span className="text-muted-foreground">Venue</span>
                {editing ? (
                  <Input className="h-7 text-sm" value={form.interviewVenue ?? ""} onChange={f("interviewVenue")} placeholder="e.g. Main Hall" />
                ) : (
                  <span className="font-medium">{val(settings.interviewVenue, "College of Nursing and Midwifery, Tanoso – Ahafo Region")}</span>
                )}
                {editing && (
                  <>
                    <span className="text-muted-foreground">Instructions</span>
                    <Input className="h-7 text-sm" value={form.interviewInstructions ?? ""} onChange={f("interviewInstructions")} placeholder="Optional instructions" />
                  </>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        These times appear on every interview day card in Schedules. Dates are set per applicant via the Scheduling page.
      </p>
    </div>
  )
}
