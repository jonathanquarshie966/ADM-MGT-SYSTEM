import * as React from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { BookOpen, CalendarDays, Clock } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Label } from "@/components/ui/label"

export default function AssessmentSettingsPage() {
  const { toast } = useToast()
  const [deadline, setDeadline] = React.useState<string>("")
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    fetch("/api/scores/scoring-deadline")
      .then(r => r.json())
      .then(data => {
        if (data.deadline) {
          // Convert ISO string to local datetime-local input format
          const d = new Date(data.deadline)
          const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
            .toISOString().slice(0, 16)
          setDeadline(local)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const isoDeadline = deadline ? new Date(deadline).toISOString() : null
      const res = await fetch("/api/scores/scoring-deadline", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deadline: isoDeadline }),
      })
      if (!res.ok) throw new Error()
      toast({ title: "Scoring deadline saved" })
    } catch {
      toast({ variant: "destructive", title: "Failed to save deadline" })
    } finally {
      setSaving(false)
    }
  }

  const handleClear = async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/scores/scoring-deadline", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deadline: null }),
      })
      if (!res.ok) throw new Error()
      setDeadline("")
      toast({ title: "Scoring deadline cleared — submissions are open" })
    } catch {
      toast({ variant: "destructive", title: "Failed to clear deadline" })
    } finally {
      setSaving(false)
    }
  }

  const deadlineDate = deadline ? new Date(deadline) : null
  const isPast = deadlineDate ? deadlineDate < new Date() : false

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Assessment Schedule</h1>
        <p className="text-muted-foreground mt-1">
          Dates are assigned per applicant via the Scheduling page. All other details are fixed.
        </p>
      </div>

      <Card className="shadow-sm">
        <CardContent className="p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
              <BookOpen className="h-3.5 w-3.5 text-amber-500" /> Aptitude Test
            </p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <span className="text-muted-foreground">Date</span><span className="font-medium">Day before each applicant's interview</span>
              <span className="text-muted-foreground">Reporting Time</span><span className="font-medium">2:00 PM</span>
              <span className="text-muted-foreground">Start Time</span><span className="font-medium">4:00 PM</span>
              <span className="text-muted-foreground">Venue</span><span className="font-medium">College ICT Lab</span>
            </div>
          </div>

          <div className="border-t pt-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
              <CalendarDays className="h-3.5 w-3.5 text-primary" /> Interview
            </p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <span className="text-muted-foreground">Date</span><span className="font-medium">Assigned per applicant via Scheduling</span>
              <span className="text-muted-foreground">Reporting Time</span><span className="font-medium">6:30 AM</span>
              <span className="text-muted-foreground">Venue</span><span className="font-medium">College of Nursing and Midwifery, Tanoso – Ahafo Region</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Scoring deadline */}
      <Card className="shadow-sm">
        <CardContent className="p-6 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1 flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-rose-500" /> Score Submission Deadline
            </p>
            <p className="text-sm text-muted-foreground">
              After this date and time, interviewers cannot submit or edit scores. Leave blank to keep submissions open.
            </p>
          </div>

          {loading ? (
            <div className="h-10 bg-muted animate-pulse rounded-md" />
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="deadline">Deadline</Label>
                <input
                  id="deadline"
                  type="datetime-local"
                  value={deadline}
                  onChange={e => setDeadline(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              {deadlineDate && (
                <p className={`text-xs font-medium ${isPast ? "text-rose-600" : "text-emerald-600"}`}>
                  {isPast
                    ? `⛔ Deadline passed — score submission is currently closed`
                    : `✅ Submissions open until ${deadlineDate.toLocaleString()}`}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? "Saving…" : "Save Deadline"}
                </Button>
                {deadline && (
                  <Button variant="outline" onClick={handleClear} disabled={saving}>
                    Clear (Keep Open)
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
