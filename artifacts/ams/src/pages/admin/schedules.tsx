import * as React from "react"
import {
  useListSchedules,
  useCreateSchedule,
  useDeleteSchedule,
  useAssignApplicantsToSchedule,
  useListApplicantsForPanelAssignment,
  getListSchedulesQueryKey,
} from "@workspace/api-client-react/api"
import type { Schedule, PanelAssignmentApplicant } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Calendar, Clock, MapPin, Users, Trash2, UserPlus, Loader2, CheckSquare, Square, Search, FlaskConical } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

const PANELS = [
  { value: "Panel A", label: "Panel A (interviewer_a)" },
  { value: "Panel B", label: "Panel B (interviewer_b)" },
]

// ── Assign Applicants Dialog ─────────────────────────────────────────────────
function AssignDialog({ schedule, onClose }: { schedule: Schedule; onClose: () => void }) {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [search, setSearch] = React.useState("")
  const [selected, setSelected] = React.useState<Set<number>>(new Set())
  const [filter, setFilter] = React.useState<"all" | "unscheduled" | "scheduled">("all")

  const isAptitude = schedule.type === "aptitude"

  // For interview schedules, filter by panel. For aptitude, show everyone.
  const { data: applicants = [], isLoading } = useListApplicantsForPanelAssignment(
    !isAptitude && schedule.panel ? { assignedPanel: schedule.panel } : {},
  )

  const assignApplicants = useAssignApplicantsToSchedule({
    mutation: {
      onSuccess: (data: any) => {
        queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() })
        toast({ title: "Applicants assigned", description: data?.message })
        onClose()
      },
      onError: (e: any) =>
        toast({ variant: "destructive", title: "Error", description: e?.data?.error }),
    },
  })

  // "Already scheduled" check differs by type
  const isScheduled = (a: PanelAssignmentApplicant) =>
    isAptitude
      ? !!a.aptitudeDate && a.aptitudeDate.trim() !== ""
      : !!a.interviewDate && a.interviewDate.trim() !== ""

  const getScheduledDate = (a: PanelAssignmentApplicant) =>
    isAptitude ? a.aptitudeDate : a.interviewDate

  const filtered = applicants.filter(a => {
    const term = search.toLowerCase()
    const matchSearch =
      !search ||
      `${a.firstName} ${a.surname}`.toLowerCase().includes(term) ||
      a.mohPin.toLowerCase().includes(term) ||
      a.programme.toLowerCase().includes(term)
    const matchFilter =
      filter === "all" ||
      (filter === "unscheduled" && !isScheduled(a)) ||
      (filter === "scheduled" && isScheduled(a))
    return matchSearch && matchFilter
  })

  const allFilteredIds = filtered.map(a => a.id)
  const allSelected = allFilteredIds.length > 0 && allFilteredIds.every(id => selected.has(id))

  const toggleAll = () => {
    setSelected(prev => {
      const next = new Set(prev)
      if (allSelected) { allFilteredIds.forEach(id => next.delete(id)) }
      else { allFilteredIds.forEach(id => next.add(id)) }
      return next
    })
  }

  const toggleOne = (id: number) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const handleAssignSelected = () => {
    if (selected.size === 0) return
    assignApplicants.mutate({ id: schedule.id, data: { applicantIds: [...selected], autoAssign: false } })
  }

  const handleAutoAssign = () => {
    assignApplicants.mutate({ id: schedule.id, data: { applicantIds: [], autoAssign: true } })
  }

  const unscheduledCount = applicants.filter(a => !isScheduled(a)).length

  return (
    <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
      <DialogHeader className="shrink-0">
        <DialogTitle className="flex items-center gap-2">
          <UserPlus className="h-5 w-5" /> Assign Applicants — {schedule.name}
        </DialogTitle>
        <p className="text-sm text-muted-foreground mt-1">
          {isAptitude
            ? "Showing all applicants. Assign them to this aptitude test session."
            : schedule.panel
              ? <>Showing applicants assigned to <strong>{schedule.panel}</strong>.</>
              : "No panel set — showing all applicants."}
        </p>
      </DialogHeader>

      {/* Summary strip */}
      <div className="shrink-0 grid grid-cols-3 gap-3 py-2">
        {[
          { label: "Total", value: applicants.length, color: "text-foreground" },
          { label: "Unscheduled", value: unscheduledCount, color: "text-amber-600" },
          { label: "Scheduled", value: applicants.length - unscheduledCount, color: "text-green-600" },
        ].map(s => (
          <div key={s.label} className="bg-muted/30 border rounded-lg p-2.5 text-center">
            <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="shrink-0 flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name, PIN or programme…"
            className="pl-9 h-9"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <Select value={filter} onValueChange={v => setFilter(v as any)}>
          <SelectTrigger className="w-[160px] h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="unscheduled">Unscheduled only</SelectItem>
            <SelectItem value="scheduled">Scheduled only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Applicant table */}
      <div className="flex-1 overflow-y-auto border rounded-lg min-h-0">
        {isLoading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <Table>
            <TableHeader className="sticky top-0 bg-muted/90 backdrop-blur-sm z-10">
              <TableRow>
                <TableHead className="w-10">
                  <button onClick={toggleAll} className="flex items-center justify-center">
                    {allSelected
                      ? <CheckSquare className="h-4 w-4 text-primary" />
                      : <Square className="h-4 w-4 text-muted-foreground" />}
                  </button>
                </TableHead>
                <TableHead>Applicant</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead>Gender</TableHead>
                <TableHead>{isAptitude ? "Aptitude Status" : "Interview Status"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    No applicants found.
                  </TableCell>
                </TableRow>
              )}
              {filtered.map(a => {
                const scheduled = isScheduled(a)
                return (
                  <TableRow
                    key={a.id}
                    className={`cursor-pointer ${selected.has(a.id) ? "bg-primary/5" : ""}`}
                    onClick={() => toggleOne(a.id)}
                  >
                    <TableCell onClick={e => e.stopPropagation()}>
                      <button onClick={() => toggleOne(a.id)}>
                        {selected.has(a.id)
                          ? <CheckSquare className="h-4 w-4 text-primary" />
                          : <Square className="h-4 w-4 text-muted-foreground" />}
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{a.firstName} {a.surname}</div>
                      <div className="text-xs font-mono text-muted-foreground">{a.mohPin}</div>
                    </TableCell>
                    <TableCell className="text-sm">{a.programme}</TableCell>
                    <TableCell className="text-sm">{a.gender}</TableCell>
                    <TableCell>
                      {scheduled ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700 border border-green-200">
                          Scheduled · {getScheduledDate(a)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 border border-amber-200">
                          Unscheduled
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <DialogFooter className="shrink-0 flex-wrap gap-2">
        <Button variant="outline" onClick={onClose} className="mr-auto">Cancel</Button>
        <Button
          variant="secondary"
          onClick={handleAutoAssign}
          disabled={assignApplicants.isPending || unscheduledCount === 0}
          title={unscheduledCount === 0 ? "No unscheduled applicants" : undefined}
        >
          {assignApplicants.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
          Auto-Assign {unscheduledCount} Unscheduled
        </Button>
        <Button
          onClick={handleAssignSelected}
          disabled={assignApplicants.isPending || selected.size === 0}
        >
          {assignApplicants.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
          Assign {selected.size > 0 ? `${selected.size} Selected` : "Selected"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function SchedulesPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const { data: schedules } = useListSchedules()

  const [activeTab, setActiveTab] = React.useState<"interview" | "aptitude">("interview")
  const [showCreate, setShowCreate] = React.useState(false)
  const [form, setForm] = React.useState({
    type: "interview" as "interview" | "aptitude",
    name: "", interviewDate: "", venue: "", time: "", panel: "", room: "", batch: "",
  })
  const [assignSchedule, setAssignSchedule] = React.useState<Schedule | null>(null)

  // Selection state
  const [selected, setSelected] = React.useState<Set<number>>(new Set())
  const [showBulkConfirm, setShowBulkConfirm] = React.useState(false)

  // Open create dialog pre-set to the active tab's type
  const openCreate = () => {
    setForm({ type: activeTab, name: "", interviewDate: "", venue: "", time: "", panel: "", room: "", batch: "" })
    setShowCreate(true)
  }

  const createSchedule = useCreateSchedule({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() })
        setShowCreate(false)
        setForm({ type: activeTab, name: "", interviewDate: "", venue: "", time: "", panel: "", room: "", batch: "" })
        toast({ title: "Schedule created successfully" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error || "Failed to create schedule" }),
    },
  })

  const deleteSchedule = useDeleteSchedule({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() })
        toast({ title: "Schedule deleted" })
      },
    },
  })

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.interviewDate || !form.venue || !form.time) {
      toast({ variant: "destructive", title: "Fill in all required fields" }); return
    }
    createSchedule.mutate({ data: form })
  }

  // Filter schedules by active tab
  const tabSchedules = schedules?.filter(s => (s.type ?? "interview") === activeTab) ?? []

  // Selection helpers (scoped to visible tab)
  const allIds = tabSchedules.map(s => s.id)
  const allSelected = allIds.length > 0 && allIds.every(id => selected.has(id))

  const toggleAll = () => {
    setSelected(prev => {
      const next = new Set(prev)
      if (allSelected) { allIds.forEach(id => next.delete(id)) }
      else { allIds.forEach(id => next.add(id)) }
      return next
    })
  }

  const toggleOne = (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const handleBulkDelete = async () => {
    const ids = [...selected]
    setShowBulkConfirm(false)
    let deleted = 0
    for (const id of ids) {
      try { await deleteSchedule.mutateAsync({ id }); deleted++ } catch {}
    }
    setSelected(new Set())
    toast({ title: `${deleted} schedule${deleted !== 1 ? "s" : ""} deleted` })
  }

  const handleSingleDelete = (id: number, name: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm(`Delete schedule "${name}"? This cannot be undone.`)) {
      deleteSchedule.mutate({ id })
      setSelected(prev => { const next = new Set(prev); next.delete(id); return next })
    }
  }

  const interviewCount = schedules?.filter(s => (s.type ?? "interview") === "interview").length ?? 0
  const aptitudeCount  = schedules?.filter(s => s.type === "aptitude").length ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Interview Schedules</h1>
          <p className="text-muted-foreground mt-1">Manage interview and aptitude test batches.</p>
        </div>
        <div className="flex items-center gap-2">
          {tabSchedules.length > 0 && (
            <Button variant="outline" size="sm" className="flex items-center gap-1.5 text-xs h-8" onClick={toggleAll}>
              {allSelected
                ? <><CheckSquare className="h-3.5 w-3.5 text-primary" /> Deselect All</>
                : <><Square className="h-3.5 w-3.5" /> Select All</>}
            </Button>
          )}
          <Button className="flex items-center gap-2" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Create Schedule
          </Button>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-1 bg-muted/40 p-1 rounded-lg w-fit border">
        {([
          { key: "interview", label: "Interview", icon: <Users className="h-4 w-4" />, count: interviewCount },
          { key: "aptitude",  label: "Aptitude Test", icon: <FlaskConical className="h-4 w-4" />, count: aptitudeCount },
        ] as const).map(tab => (
          <button
            key={tab.key}
            onClick={() => { setActiveTab(tab.key); setSelected(new Set()) }}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-background text-foreground shadow-sm border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.icon} {tab.label}
            <span className={`ml-1 text-xs px-1.5 py-0.5 rounded-full font-bold ${
              activeTab === tab.key ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
            }`}>{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="bg-destructive/5 border border-destructive/20 rounded-lg px-4 py-2.5 flex items-center gap-3">
          <span className="text-sm font-semibold text-destructive">{selected.size} selected</span>
          <Button size="sm" variant="destructive" className="h-7 text-xs flex items-center gap-1.5" onClick={() => setShowBulkConfirm(true)} disabled={deleteSchedule.isPending}>
            <Trash2 className="h-3.5 w-3.5" /> Delete Selected
          </Button>
          <Button size="sm" variant="ghost" className="h-7 text-xs ml-auto" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        </div>
      )}

      {/* Schedule cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tabSchedules.map((schedule) => (
          <Card
            key={schedule.id}
            className={`border-border/50 shadow-sm hover:shadow-md transition-shadow relative ${selected.has(schedule.id) ? "ring-2 ring-primary border-primary/50" : ""}`}
          >
            {/* Checkbox overlay */}
            <button
              onClick={(e) => toggleOne(schedule.id, e)}
              className="absolute top-3 right-3 z-10 h-5 w-5 flex items-center justify-center text-muted-foreground hover:text-primary transition-colors"
              title="Select"
            >
              {selected.has(schedule.id)
                ? <CheckSquare className="h-5 w-5 text-primary" />
                : <Square className="h-5 w-5" />}
            </button>

            <CardHeader className="pb-3 flex flex-row items-start justify-between bg-muted/20 border-b pr-10">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {schedule.type === "aptitude"
                    ? <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200"><FlaskConical className="h-3 w-3" /> Aptitude</span>
                    : <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200"><Users className="h-3 w-3" /> Interview</span>
                  }
                </div>
                <CardTitle className="text-lg">{schedule.name}</CardTitle>
                <div className="flex items-center text-sm text-muted-foreground mt-1 gap-4">
                  <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {schedule.interviewDate}</span>
                  <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {schedule.time}</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground flex items-center gap-2"><MapPin className="h-4 w-4" /> Venue</span>
                  <span className="font-medium text-right">{schedule.venue}<br /><span className="text-xs text-muted-foreground">Room: {schedule.room || "N/A"}</span></span>
                </div>
                {schedule.type !== "aptitude" && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> Panel</span>
                    <span className="font-medium">{schedule.panel || "Unassigned"}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> Applicants</span>
                  <span className="font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full">{schedule.applicantCount || 0}</span>
                </div>
              </div>
              <div className="mt-6 flex gap-2">
                <Button variant="outline" size="sm" className="w-full flex items-center gap-2" onClick={() => setAssignSchedule(schedule)}>
                  <UserPlus className="h-4 w-4" /> Assign Applicants
                </Button>
                <Button
                  variant="ghost" size="icon"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                  onClick={(e) => handleSingleDelete(schedule.id, schedule.name, e)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        {tabSchedules.length === 0 && (
          <div className="col-span-full py-12 text-center border-2 border-dashed rounded-lg bg-muted/5">
            {activeTab === "aptitude"
              ? <FlaskConical className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
              : <Calendar className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />}
            <h3 className="text-lg font-medium text-foreground">
              No {activeTab === "aptitude" ? "aptitude test" : "interview"} schedules yet
            </h3>
            <p className="text-muted-foreground mt-1 mb-4">Create your first schedule batch.</p>
            <Button onClick={openCreate}>Create Schedule</Button>
          </div>
        )}
      </div>

      {/* ── Bulk Delete Confirm ── */}
      <Dialog open={showBulkConfirm} onOpenChange={setShowBulkConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle className="text-destructive flex items-center gap-2"><Trash2 className="h-5 w-5" /> Delete {selected.size} Schedules?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This will permanently delete {selected.size} schedule{selected.size !== 1 ? "s" : ""}. Applicants assigned to these schedules will be unscheduled. This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleBulkDelete} disabled={deleteSchedule.isPending}>
              {deleteSchedule.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : `Delete ${selected.size} Schedules`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Create Schedule Dialog ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Create Schedule</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              {/* Type selector */}
              <div className="col-span-2 space-y-1.5">
                <Label>Schedule Type *</Label>
                <div className="flex gap-2">
                  {([
                    { value: "interview", label: "Interview", icon: <Users className="h-4 w-4" /> },
                    { value: "aptitude",  label: "Aptitude Test", icon: <FlaskConical className="h-4 w-4" /> },
                  ] as const).map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, type: opt.value }))}
                      className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md border text-sm font-medium transition-all ${
                        form.type === opt.value
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-muted-foreground border-input hover:text-foreground"
                      }`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label>Schedule Name *</Label>
                <Input placeholder={form.type === "aptitude" ? "e.g. Aptitude Test — Batch A" : "e.g. Interview Batch A — Morning"} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>{form.type === "aptitude" ? "Test Date *" : "Interview Date *"}</Label>
                <Input type="date" value={form.interviewDate} onChange={e => setForm(f => ({ ...f, interviewDate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Time *</Label>
                <Input type="time" value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))} />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Venue *</Label>
                <Input placeholder="e.g. Main Hall" value={form.venue} onChange={e => setForm(f => ({ ...f, venue: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Room (optional)</Label>
                <Input placeholder="e.g. Room 1" value={form.room} onChange={e => setForm(f => ({ ...f, room: e.target.value }))} />
              </div>
              {form.type === "interview" ? (
                <div className="space-y-1.5">
                  <Label>Panel</Label>
                  <Select value={form.panel} onValueChange={v => setForm(f => ({ ...f, panel: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select panel" /></SelectTrigger>
                    <SelectContent>{PANELS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label>Batch (optional)</Label>
                  <Input placeholder="e.g. Batch 1" value={form.batch} onChange={e => setForm(f => ({ ...f, batch: e.target.value }))} />
                </div>
              )}
              {form.type === "interview" && (
                <div className="col-span-2 space-y-1.5">
                  <Label>Batch (optional)</Label>
                  <Input placeholder="e.g. Batch 1" value={form.batch} onChange={e => setForm(f => ({ ...f, batch: e.target.value }))} />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={createSchedule.isPending}>
                {createSchedule.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Schedule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Assign Applicants Dialog ── */}
      <Dialog open={assignSchedule !== null} onOpenChange={() => setAssignSchedule(null)}>
        {assignSchedule && (
          <AssignDialog schedule={assignSchedule} onClose={() => setAssignSchedule(null)} />
        )}
      </Dialog>
    </div>
  )
}
