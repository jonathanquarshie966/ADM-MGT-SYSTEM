import * as React from "react"
import {
  useListSmsTemplates,
  useSendBulkSms,
  useListSmsLogs,
  useListSchedules,
  useListApplicants,
} from "@workspace/api-client-react/api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  MessageSquare, Send, Clock, RefreshCw, Users, FlaskConical,
  Info, GraduationCap, CreditCard, BadgeCheck, UserRound, Search,
} from "lucide-react"

// ── Placeholder tokens ────────────────────────────────────────────────────────
const PLACEHOLDERS = [
  { token: "{name}",           desc: "Full name" },
  { token: "{first_name}",     desc: "First name" },
  { token: "{surname}",        desc: "Surname" },
  { token: "{pin}",            desc: "MOH PIN" },
  { token: "{programme}",      desc: "Programme" },
  { token: "{interview_date}", desc: "Interview date" },
  { token: "{aptitude_date}",  desc: "Aptitude test date" },
  { token: "{date}",           desc: "Interview date (fallback to aptitude)" },
]

// ── Quick message templates for admitted applicants ───────────────────────────
const QUICK_MESSAGES = [
  {
    label: "Admission Congratulations",
    icon: <GraduationCap className="h-3.5 w-3.5" />,
    text: "Congratulations {first_name}! You have been granted Temporary Admission into the {programme} programme at CNM Tanoso. Please report to the school with the required documents.",
  },
  {
    label: "Fees & Payment Notice",
    icon: <CreditCard className="h-3.5 w-3.5" />,
    text: "Dear {first_name}, this is a reminder to complete your school fees payment for the {programme} programme. Contact the finance office for payment details. MOH PIN: {pin}.",
  },
  {
    label: "Reporting Date",
    icon: <BadgeCheck className="h-3.5 w-3.5" />,
    text: "Dear {first_name}, you are required to report to CNM Tanoso on [DATE] for registration and orientation for the {programme} programme. Bring your admission letter and relevant documents.",
  },
]

const PROGRAMMES = [
  "General Nursing",
  "Midwifery",
  "Community Health",
  "Mental Health",
]

const STATUS_GROUPS = [
  { value: "Temporary Admission", label: "Temporary Admission", color: "text-emerald-700" },
  { value: "Shortlisted",         label: "Shortlisted",         color: "text-blue-700" },
  { value: "Verified",            label: "Verified",            color: "text-violet-700" },
  { value: "Invited for Interview", label: "Invited for Interview", color: "text-amber-700" },
  { value: "Interview Completed", label: "Interview Completed", color: "text-sky-700" },
  { value: "Not Selected",        label: "Not Selected",        color: "text-red-700" },
]

type RecipientGroup =
  | "all"
  | "qualified"
  | "status"
  | "programme"
  | "interview_schedule"
  | "aptitude_schedule"
  | "single"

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

  const [message, setMessage]               = React.useState("")
  const [group, setGroup]                   = React.useState<RecipientGroup>("qualified")
  const [programme, setProgramme]           = React.useState("all")
  const [statusValue, setStatusValue]       = React.useState("Temporary Admission")
  const [statusProg, setStatusProg]         = React.useState("all")
  const [selectedScheduleId, setSelectedScheduleId] = React.useState("")

  // Single-applicant picker state
  const [singleSearch, setSingleSearch]     = React.useState("")
  const [debouncedSingle, setDebouncedSingle] = React.useState("")
  const [pickedApplicant, setPickedApplicant] = React.useState<{ id: number; name: string; phone: string | null } | null>(null)
  const [showDropdown, setShowDropdown]     = React.useState(false)

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSingle(singleSearch), 350)
    return () => clearTimeout(t)
  }, [singleSearch])

  const { data: singleResults } = useListApplicants({
    search: debouncedSingle || undefined,
    limit: 8,
  })

  const interviewSchedules = schedules?.filter(s => (s.type ?? "interview") === "interview") ?? []
  const aptitudeSchedules  = schedules?.filter(s => s.type === "aptitude") ?? []

  // Insert a placeholder at cursor position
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

  // Build the filter object sent to the API
  const buildFilter = (): Record<string, unknown> => {
    switch (group) {
      case "single":
        return pickedApplicant ? { applicantIds: [pickedApplicant.id] } : {}
      case "qualified":
        return { qualified: true }
      case "status":
        return statusProg !== "all"
          ? { status: statusValue, programme: statusProg }
          : { status: statusValue }
      case "programme":
        return programme !== "all" ? { programme } : { all: true }
      case "interview_schedule":
        return selectedScheduleId ? { scheduleId: Number(selectedScheduleId) } : { all: true }
      case "aptitude_schedule":
        return selectedScheduleId ? { aptitudeScheduleId: Number(selectedScheduleId) } : { all: true }
      default:
        return { all: true }
    }
  }

  // Human-readable label for confirm dialog
  const recipientLabel = (): string => {
    switch (group) {
      case "single":      return pickedApplicant ? pickedApplicant.name : "selected applicant"
      case "qualified":   return "all qualified/admitted applicants (Shortlisted, Verified & Temporary Admission)"
      case "status": {
        const prog = statusProg !== "all" ? ` — ${statusProg}` : ""
        return `all "${statusValue}"${prog} applicants`
      }
      case "programme":   return programme !== "all" ? `all ${programme} applicants` : "all applicants"
      case "interview_schedule": {
        const s = schedules?.find(x => x.id.toString() === selectedScheduleId)
        return s ? `applicants in schedule "${s.name}"` : "selected schedule"
      }
      case "aptitude_schedule": {
        const s = schedules?.find(x => x.id.toString() === selectedScheduleId)
        return s ? `applicants in aptitude schedule "${s.name}"` : "selected schedule"
      }
      default: return "all applicants"
    }
  }

  const handleSend = () => {
    if (!message.trim()) return
    if (group === "single" && !pickedApplicant) {
      toast({ variant: "destructive", title: "No applicant selected", description: "Search and pick an applicant first." }); return
    }
    if ((group === "interview_schedule" || group === "aptitude_schedule") && !selectedScheduleId) {
      toast({ variant: "destructive", title: "Select a schedule", description: "Choose a schedule first." }); return
    }
    if (!confirm(`Send this SMS to ${recipientLabel()}?`)) return
    sendSms.mutate({ data: { message, filter: buildFilter() } })
  }

  const selectedSchedule = schedules?.find(s => s.id.toString() === selectedScheduleId)

  const RECIPIENT_GROUPS: { key: RecipientGroup; label: string; icon: React.ReactNode; highlight?: boolean }[] = [
    { key: "single",              label: "Single Applicant",       icon: <UserRound className="h-3.5 w-3.5" /> },
    { key: "qualified",           label: "Qualified / Admitted",   icon: <GraduationCap className="h-3.5 w-3.5" />, highlight: true },
    { key: "status",              label: "By Status",              icon: <BadgeCheck className="h-3.5 w-3.5" /> },
    { key: "programme",           label: "By Programme",           icon: <Users className="h-3.5 w-3.5" /> },
    { key: "interview_schedule",  label: "Interview Schedule",     icon: <Users className="h-3.5 w-3.5" /> },
    { key: "aptitude_schedule",   label: "Aptitude Schedule",      icon: <FlaskConical className="h-3.5 w-3.5" /> },
    { key: "all",                 label: "All Applicants",         icon: <Users className="h-3.5 w-3.5" /> },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Bulk SMS</h1>
        <p className="text-muted-foreground mt-1">Send personalised messages to applicants by status, programme, or schedule.</p>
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

            {/* Quick message shortcuts for admitted applicants */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5"><GraduationCap className="h-3.5 w-3.5 text-emerald-600" /> Quick Messages for Admitted Applicants</Label>
              <div className="flex flex-col gap-1.5">
                {QUICK_MESSAGES.map(qm => (
                  <button
                    key={qm.label}
                    type="button"
                    onClick={() => { setMessage(qm.text); setGroup("qualified") }}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border text-sm text-left bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100 transition-colors"
                  >
                    {qm.icon}
                    <span className="font-medium">{qm.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t pt-4 space-y-2">
              <Label>Or Load a Saved Template</Label>
              <Select onValueChange={handleTemplateSelect}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Choose a saved template…" />
                </SelectTrigger>
                <SelectContent>
                  {templates?.map(t => (
                    <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>
                  ))}
                  {templates?.length === 0 && (
                    <SelectItem value="none" disabled>No templates saved yet</SelectItem>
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
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 min-h-[130px] resize-y"
                  placeholder="Type your message… or click a quick message above."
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

            {/* Recipient group selector */}
            <div className="space-y-3">
              <Label>Recipient Group</Label>
              <div className="grid grid-cols-2 gap-2">
                {RECIPIENT_GROUPS.map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => { setGroup(opt.key); setSelectedScheduleId("") }}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all text-left ${
                      group === opt.key
                        ? opt.highlight
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-primary text-primary-foreground border-primary"
                        : opt.highlight
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                          : "bg-background text-muted-foreground border-input hover:text-foreground"
                    }`}
                  >
                    {opt.icon} {opt.label}
                  </button>
                ))}
              </div>

              {/* Sub-filters per group */}
              {group === "single" && (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      className="pl-9 bg-background"
                      placeholder="Search by name or MOH PIN…"
                      value={singleSearch}
                      onChange={e => { setSingleSearch(e.target.value); setShowDropdown(true); if (!e.target.value) setPickedApplicant(null) }}
                      onFocus={() => setShowDropdown(true)}
                    />
                    {/* Dropdown results */}
                    {showDropdown && debouncedSingle && (singleResults?.data?.length ?? 0) > 0 && !pickedApplicant && (
                      <div className="absolute z-20 mt-1 w-full rounded-md border bg-background shadow-lg max-h-52 overflow-y-auto">
                        {singleResults?.data?.map(a => (
                          <button
                            key={a.id}
                            type="button"
                            className="flex w-full items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted/60 transition-colors text-left"
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => {
                              setPickedApplicant({ id: a.id, name: `${a.surname}, ${a.firstName}`, phone: (a as any).phoneNumber ?? null })
                              setSingleSearch(`${a.surname}, ${a.firstName}`)
                              setShowDropdown(false)
                            }}
                          >
                            <UserRound className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div>
                              <p className="font-medium">{a.surname}, {a.firstName}</p>
                              <p className="text-xs text-muted-foreground font-mono">{a.mohPin} · {a.programme}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Selected applicant card */}
                  {pickedApplicant && (
                    <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
                      <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 font-bold text-sm">
                        {pickedApplicant.name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{pickedApplicant.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {pickedApplicant.phone
                            ? <span className="font-mono">{pickedApplicant.phone}</span>
                            : <span className="text-destructive">No phone number on file</span>
                          }
                        </p>
                      </div>
                      <button
                        type="button"
                        className="text-xs text-muted-foreground hover:text-destructive transition-colors shrink-0"
                        onClick={() => { setPickedApplicant(null); setSingleSearch("") }}
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>
              )}

              {group === "qualified" && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-sm text-emerald-800 flex items-start gap-2">
                  <GraduationCap className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>Sends to all applicants with status <strong>Shortlisted</strong>, <strong>Verified</strong>, or <strong>Temporary Admission</strong>.</span>
                </div>
              )}

              {group === "status" && (
                <div className="space-y-2">
                  <Select value={statusValue} onValueChange={setStatusValue}>
                    <SelectTrigger className="bg-background"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUS_GROUPS.map(s => (
                        <SelectItem key={s.value} value={s.value}>
                          <span className={s.color}>{s.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={statusProg} onValueChange={setStatusProg}>
                    <SelectTrigger className="bg-background"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Programmes</SelectItem>
                      {PROGRAMMES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {group === "programme" && (
                <Select value={programme} onValueChange={setProgramme}>
                  <SelectTrigger className="bg-background"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Programmes</SelectItem>
                    {PROGRAMMES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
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
                      {interviewSchedules.length === 0 && <SelectItem value="" disabled>No interview schedules yet</SelectItem>}
                      {interviewSchedules.map(s => (
                        <SelectItem key={s.id} value={s.id.toString()}>
                          {s.name} · {s.interviewDate}{s.panel ? ` · ${s.panel}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedSchedule && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/30 border rounded-lg px-3 py-2">
                      <Users className="h-4 w-4 shrink-0" />
                      <span><strong>{selectedSchedule.applicantCount ?? 0}</strong> applicants assigned · <span className="font-mono text-xs">{selectedSchedule.interviewDate}</span></span>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">Use <span className="font-mono bg-muted px-1 rounded">{"{date}"}</span> — each applicant gets their own date.</p>
                </div>
              )}

              {group === "aptitude_schedule" && (
                <div className="space-y-2">
                  <Select value={selectedScheduleId} onValueChange={setSelectedScheduleId}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Choose an aptitude test schedule…" />
                    </SelectTrigger>
                    <SelectContent>
                      {aptitudeSchedules.length === 0 && <SelectItem value="" disabled>No aptitude schedules yet</SelectItem>}
                      {aptitudeSchedules.map(s => (
                        <SelectItem key={s.id} value={s.id.toString()}>
                          {s.name} · {s.interviewDate}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedSchedule && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/30 border rounded-lg px-3 py-2">
                      <Users className="h-4 w-4 shrink-0" />
                      <span><strong>{selectedSchedule.applicantCount ?? 0}</strong> applicants assigned</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <Button
              className="w-full"
              size="lg"
              onClick={handleSend}
              disabled={!message.trim() || sendSms.isPending}
            >
              {sendSms.isPending
                ? "Sending…"
                : <><Send className="mr-2 h-4 w-4" /> Send Bulk SMS</>
              }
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
          <CardContent className="p-0 flex-1 overflow-auto max-h-[620px]">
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
                {(!logs || logs.length === 0) && (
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
