import * as React from "react"
import {
  useListSmsTemplates,
  useSendBulkSms,
  useListSmsLogs,
  useListSchedules,
} from "@workspace/api-client-react/api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MessageSquare, Send, Clock, RefreshCw, Users, FlaskConical, Info } from "lucide-react"

// ── Placeholder chips shown as inline hints ───────────────────────────────────
const PLACEHOLDERS = [
  { token: "{name}",           desc: "Full name" },
  { token: "{first_name}",     desc: "First name" },
  { token: "{surname}",        desc: "Surname" },
  { token: "{pin}",            desc: "MOH PIN" },
  { token: "{interview_date}", desc: "Interview date" },
  { token: "{aptitude_date}",  desc: "Aptitude test date" },
  { token: "{date}",           desc: "Interview date (fallback to aptitude)" },
]

type RecipientGroup = "all" | "programme" | "interview_schedule" | "aptitude_schedule"

export default function SmsPage() {
  const { toast } = useToast()
  const { data: templates } = useListSmsTemplates()
  const { data: logs, refetch } = useListSmsLogs()
  const { data: schedules } = useListSchedules()

  const sendSms = useSendBulkSms({
    mutation: {
      onSuccess: (data: any) => {
        toast({
          title: "SMS Campaign Sent",
          description: `${data.sent} sent · ${data.failed} failed · ${data.total} total recipients.`,
        })
        setMessage("")
        setSelectedScheduleId("")
        refetch()
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error }),
    },
  })

  const [message, setMessage] = React.useState("")
  const [group, setGroup] = React.useState<RecipientGroup>("all")
  const [programme, setProgramme] = React.useState("all")
  const [selectedScheduleId, setSelectedScheduleId] = React.useState("")

  // Derived lists
  const interviewSchedules = schedules?.filter(s => (s.type ?? "interview") === "interview") ?? []
  const aptitudeSchedules  = schedules?.filter(s => s.type === "aptitude") ?? []

  // Insert a placeholder token at the cursor / end of textarea
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const insertToken = (token: string) => {
    const el = textareaRef.current
    if (!el) { setMessage(m => m + token); return }
    const start = el.selectionStart
    const end   = el.selectionEnd
    const next  = message.slice(0, start) + token + message.slice(end)
    setMessage(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const handleTemplateSelect = (val: string) => {
    const tmpl = templates?.find(t => t.id.toString() === val)
    if (tmpl) setMessage(tmpl.message)
  }

  // Build the filter object for the API
  const buildFilter = () => {
    if (group === "programme" && programme !== "all") return { programme }
    if (group === "interview_schedule" && selectedScheduleId)
      return { scheduleId: Number(selectedScheduleId) }
    if (group === "aptitude_schedule" && selectedScheduleId)
      return { aptitudeScheduleId: Number(selectedScheduleId) }
    return { all: true }
  }

  const selectedSchedule = schedules?.find(s => s.id.toString() === selectedScheduleId)

  const handleSend = () => {
    if (!message.trim()) return
    if (group === "interview_schedule" && !selectedScheduleId) {
      toast({ variant: "destructive", title: "Select a schedule", description: "Choose an interview schedule first." }); return
    }
    if (group === "aptitude_schedule" && !selectedScheduleId) {
      toast({ variant: "destructive", title: "Select a schedule", description: "Choose an aptitude schedule first." }); return
    }
    const label = selectedSchedule
      ? `applicants in "${selectedSchedule.name}"`
      : group === "programme" && programme !== "all"
        ? `${programme} applicants`
        : "all applicants"
    if (!confirm(`Send this SMS to ${label}?`)) return
    sendSms.mutate({ data: { message, filter: buildFilter() } })
  }

  // Recipient count hint
  const recipientHint = () => {
    if (group === "interview_schedule" || group === "aptitude_schedule") {
      if (!selectedSchedule) return null
      return (
        <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/30 border rounded-lg px-3 py-2">
          <Users className="h-4 w-4 shrink-0" />
          <span>
            <strong>{selectedSchedule.applicantCount ?? 0}</strong> applicant
            {selectedSchedule.applicantCount !== 1 ? "s" : ""} assigned to this schedule ·{" "}
            <span className="text-xs font-mono">{selectedSchedule.interviewDate}</span>
          </span>
        </div>
      )
    }
    return null
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bulk SMS</h1>
          <p className="text-muted-foreground mt-1">Send personalised messages with each applicant's specific date.</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* ── Compose ── */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="border-b bg-muted/20">
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Compose Message
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-5">

            {/* Template picker */}
            <div className="space-y-2">
              <Label>Quick Templates</Label>
              <Select onValueChange={handleTemplateSelect}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Load a pre-written template…" />
                </SelectTrigger>
                <SelectContent>
                  {templates?.map(t => (
                    <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>
                  ))}
                  {templates?.length === 0 && (
                    <SelectItem value="none" disabled>No templates available</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Message textarea */}
            <div className="space-y-2">
              <Label>Message</Label>
              <div className="relative">
                <textarea
                  ref={textareaRef}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 min-h-[140px] resize-y"
                  placeholder="Type your message… click a placeholder below to insert it."
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                />
                <div className="absolute bottom-2 right-2 text-xs text-muted-foreground">
                  {message.length} chars
                </div>
              </div>

              {/* Placeholder chips */}
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Info className="h-3 w-3" /> Click to insert personalisation tokens:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PLACEHOLDERS.map(p => (
                    <button
                      key={p.token}
                      type="button"
                      onClick={() => insertToken(p.token)}
                      title={p.desc}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-mono border border-primary/20 hover:bg-primary/20 transition-colors"
                    >
                      {p.token}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Recipient group */}
            <div className="space-y-3">
              <Label>Recipient Group</Label>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { key: "all",                label: "All Applicants",        icon: <Users className="h-3.5 w-3.5" /> },
                  { key: "programme",          label: "By Programme",          icon: <Users className="h-3.5 w-3.5" /> },
                  { key: "interview_schedule", label: "Interview Schedule",    icon: <Users className="h-3.5 w-3.5" /> },
                  { key: "aptitude_schedule",  label: "Aptitude Schedule",     icon: <FlaskConical className="h-3.5 w-3.5" /> },
                ] as const).map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => { setGroup(opt.key); setSelectedScheduleId("") }}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all text-left ${
                      group === opt.key
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground border-input hover:text-foreground"
                    }`}
                  >
                    {opt.icon} {opt.label}
                  </button>
                ))}
              </div>

              {/* Secondary filter for group */}
              {group === "programme" && (
                <Select value={programme} onValueChange={setProgramme}>
                  <SelectTrigger className="bg-background"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Programmes</SelectItem>
                    <SelectItem value="Registered General Nursing">Registered General Nursing</SelectItem>
                    <SelectItem value="Registered Public Health Nursing">Registered Public Health Nursing</SelectItem>
                    <SelectItem value="Registered Midwifery">Registered Midwifery</SelectItem>
                    <SelectItem value="Registered Nurse Assistant Preventive">Registered Nurse Assistant Preventive</SelectItem>
                  </SelectContent>
                </Select>
              )}

              {group === "interview_schedule" && (
                <div className="space-y-2">
                  <Select value={selectedScheduleId} onValueChange={setSelectedScheduleId}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Choose an interview schedule…" />
                    </SelectTrigger>
                    <SelectContent>
                      {interviewSchedules.length === 0 && (
                        <SelectItem value="" disabled>No interview schedules yet</SelectItem>
                      )}
                      {interviewSchedules.map(s => (
                        <SelectItem key={s.id} value={s.id.toString()}>
                          {s.name} · {s.interviewDate} {s.panel ? `· ${s.panel}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {recipientHint()}
                  <p className="text-xs text-muted-foreground">
                    Use <span className="font-mono bg-muted px-1 rounded">{"{date}"}</span> or{" "}
                    <span className="font-mono bg-muted px-1 rounded">{"{interview_date}"}</span> — each applicant gets their own date.
                  </p>
                </div>
              )}

              {group === "aptitude_schedule" && (
                <div className="space-y-2">
                  <Select value={selectedScheduleId} onValueChange={setSelectedScheduleId}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Choose an aptitude test schedule…" />
                    </SelectTrigger>
                    <SelectContent>
                      {aptitudeSchedules.length === 0 && (
                        <SelectItem value="" disabled>No aptitude schedules yet</SelectItem>
                      )}
                      {aptitudeSchedules.map(s => (
                        <SelectItem key={s.id} value={s.id.toString()}>
                          {s.name} · {s.interviewDate}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {recipientHint()}
                  <p className="text-xs text-muted-foreground">
                    Use <span className="font-mono bg-muted px-1 rounded">{"{date}"}</span> or{" "}
                    <span className="font-mono bg-muted px-1 rounded">{"{aptitude_date}"}</span> — each applicant gets their own test date.
                  </p>
                </div>
              )}
            </div>

            <Button
              className="w-full"
              size="lg"
              onClick={handleSend}
              disabled={!message.trim() || sendSms.isPending}
            >
              {sendSms.isPending ? "Sending…" : <><Send className="mr-2 h-4 w-4" /> Send Bulk SMS</>}
            </Button>
          </CardContent>
        </Card>

        {/* ── Dispatch log ── */}
        <Card className="border-border/50 shadow-sm flex flex-col">
          <CardHeader className="border-b bg-muted/20 flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Recent Dispatch Log
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-auto max-h-[600px]">
            <Table>
              <TableHeader className="sticky top-0 bg-muted/90 backdrop-blur z-10">
                <TableRow>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Message Preview</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs?.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-mono text-xs">{log.recipient}</TableCell>
                    <TableCell className="max-w-[220px] truncate text-xs" title={log.message}>
                      {log.message}
                    </TableCell>
                    <TableCell>
                      {log.status === "sent" ? (
                        <Badge variant="success" className="text-[10px]">Sent</Badge>
                      ) : log.status === "failed" ? (
                        <Badge variant="destructive" className="text-[10px]">Failed</Badge>
                      ) : (
                        <Badge variant="warning" className="text-[10px]">Pending</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {logs?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="h-32 text-center text-muted-foreground">
                      No SMS logs yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
