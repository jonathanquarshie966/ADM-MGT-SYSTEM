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
import {
  Plus, Calendar, Clock, MapPin, Users, Trash2, UserPlus,
  Loader2, CheckSquare, Square, Search, BookOpen, FlaskConical,
  CalendarRange,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"

const PANELS = [
  { value: "Panel A", label: "Panel A (interviewer_a)" },
  { value: "Panel B", label: "Panel B (interviewer_b)" },
]

// Fixed daily times — displayed on each card; editable via Assessment Schedule settings
const COUNSELLING_TIME = "1:00 PM"
const TEST_TIME        = "2:00 PM"

// ── Assign Applicants Dialog ─────────────────────────────────────────────────
function AssignDialog({ schedule, onClose }: { schedule: Schedule; onClose: () => void }) {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [search, setSearch] = React.useState("")
  const [selected, setSelected] = React.useState<Set<number>>(new Set())
  const [filter, setFilter] = React.useState<"all" | "unscheduled" | "scheduled">("all")

  const { data: applicants = [], isLoading } = useListApplicantsForPanelAssignment(
    schedule.panel ? { assignedPanel: schedule.panel } : {},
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

  const isScheduled = (a: PanelAssignmentApplicant) =>
    !!a.interviewDate && a.interviewDate.trim() !== ""

  const getScheduledDate = (a: PanelAssignmentApplicant) => a.interviewDate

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
          {schedule.panel
            ? <>Showing applicants assigned to <strong>{schedule.panel}</strong>.</>
            : "No panel set — showing all applicants."}
        </p>
      </DialogHeader>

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
                <TableHead>Interview Status</TableHead>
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

  // Single-day create form
  const [showCreate, setShowCreate] = React.useState(false)
  const [form, setForm] = React.useState({
    name: "", interviewDate: "", venue: "", time: "", panel: "", room: "", batch: "",
  })

  // 14-day bulk create form
  const [showBulk, setShowBulk] = React.useState(false)
  const [bulkForm, setBulkForm] = React.useState({
    startDate: "", days: "14", venue: "", time: "", panel: "", room: "",
  })
  const [bulkCreating, setBulkCreating] = React.useState(false)

  const [assignSchedule, setAssignSchedule] = React.useState<Schedule | null>(null)

  // Selection state
  const [selected, setSelected] = React.useState<Set<number>>(new Set())
  const [showBulkConfirm, setShowBulkConfirm] = React.useState(false)

  const createSchedule = useCreateSchedule({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() })
        setShowCreate(false)
        setForm({ name: "", interviewDate: "", venue: "", time: "", panel: "", room: "", batch: "" })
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
    createSchedule.mutate({ data: { ...form, type: "interview" } })
  }

  // Bulk create: generate consecutive dates starting from startDate
  const handleBulkCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const days = Math.max(1, Math.min(14, parseInt(bulkForm.days) || 14))
    if (!bulkForm.startDate || !bulkForm.venue || !bulkForm.time) {
      toast({ variant: "destructive", title: "Fill in all required fields" }); return
    }
    setBulkCreating(true)
    const [y, m, d] = bulkForm.startDate.split("-").map(Number)
    let created = 0
    for (let i = 0; i < days; i++) {
      const dt = new Date(y, m - 1, d + i)
      const dateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`
      const displayDate = dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
      try {
        await createSchedule.mutateAsync({
          data: {
            type: "interview",
            name: `Interview Day ${i + 1} — ${displayDate}`,
            interviewDate: dateStr,
            venue: bulkForm.venue,
            time: bulkForm.time,
            panel: bulkForm.panel || undefined,
            room: bulkForm.room || undefined,
          },
        })
        created++
      } catch {}
    }
    setBulkCreating(false)
    setShowBulk(false)
    setBulkForm({ startDate: "", days: "14", venue: "", time: "", panel: "", room: "" })
    toast({ title: `${created} interview day${created !== 1 ? "s" : ""} created` })
  }

  // Only show interview-type schedules (simplified — no aptitude tab)
  const visibleSchedules = (schedules ?? []).filter(s => (s.type ?? "interview") === "interview")

  // Selection helpers
  const allIds = visibleSchedules.map(s => s.id)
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Interview Schedules</h1>
          <p className="text-muted-foreground mt-1">
            Each day automatically includes Registration &amp; Counselling (1:00 PM) and Aptitude Test (2:00 PM).
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {visibleSchedules.length > 0 && (
            <Button variant="outline" size="sm" className="flex items-center gap-1.5 text-xs h-8" onClick={toggleAll}>
              {allSelected
                ? <><CheckSquare className="h-3.5 w-3.5 text-primary" /> Deselect All</>
                : <><Square className="h-3.5 w-3.5" /> Select All</>}
            </Button>
          )}
          <Button variant="outline" className="flex items-center gap-2" onClick={() => setShowBulk(true)}>
            <CalendarRange className="h-4 w-4" /> Create 14-Day Block
          </Button>
          <Button className="flex items-center gap-2" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" /> Add Single Day
          </Button>
        </div>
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
        {visibleSchedules.map((schedule) => (
          <Card
            key={schedule.id}
            className={`border-border/50 shadow-sm hover:shadow-md transition-shadow relative ${selected.has(schedule.id) ? "ring-2 ring-primary border-primary/50" : ""}`}
          >
            {/* Checkbox */}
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
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
                    <Users className="h-3 w-3" /> Interview Day
                  </span>
                </div>
                <CardTitle className="text-lg">{schedule.name}</CardTitle>
                <div className="flex items-center text-sm text-muted-foreground mt-1 gap-4">
                  <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {schedule.interviewDate}</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {/* Auto-included daily timeline */}
              <div className="mb-4 space-y-1 text-xs border rounded-md bg-muted/20 px-3 py-2">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="flex items-center gap-1.5"><BookOpen className="h-3 w-3 text-amber-500" /> Registration &amp; Counselling</span>
                  <span className="font-semibold text-foreground">{COUNSELLING_TIME}</span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="flex items-center gap-1.5"><FlaskConical className="h-3 w-3 text-indigo-500" /> Aptitude Test</span>
                  <span className="font-semibold text-foreground">{TEST_TIME}</span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="flex items-center gap-1.5"><Users className="h-3 w-3 text-primary" /> Interview</span>
                  <span className="font-semibold text-foreground">{schedule.time}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground flex items-center gap-2"><MapPin className="h-4 w-4" /> Venue</span>
                  <span className="font-medium text-right">{schedule.venue}<br />{schedule.room && <span className="text-xs text-muted-foreground">Room: {schedule.room}</span>}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> Panel</span>
                  <span className="font-medium">{schedule.panel || "Unassigned"}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> Applicants</span>
                  <span className="font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full">{schedule.applicantCount || 0}</span>
                </div>
              </div>
              <div className="mt-5 flex gap-2">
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

        {visibleSchedules.length === 0 && (
          <div className="col-span-full py-12 text-center border-2 border-dashed rounded-lg bg-muted/5">
            <Calendar className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground">No interview schedules yet</h3>
            <p className="text-muted-foreground mt-1 mb-4">Create a single day or a 14-day block to get started.</p>
            <div className="flex justify-center gap-3">
              <Button variant="outline" onClick={() => setShowBulk(true)}><CalendarRange className="h-4 w-4 mr-2" /> 14-Day Block</Button>
              <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-2" /> Single Day</Button>
            </div>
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

      {/* ── Single Day Create ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Plus className="h-5 w-5" /> Add Interview Day</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label>Schedule Name *</Label>
                <Input placeholder="e.g. Interview Batch A — Morning" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Interview Date *</Label>
                <Input type="date" value={form.interviewDate} onChange={e => setForm(f => ({ ...f, interviewDate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Interview Time *</Label>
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
              <div className="space-y-1.5">
                <Label>Panel</Label>
                <Select value={form.panel} onValueChange={v => setForm(f => ({ ...f, panel: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select panel" /></SelectTrigger>
                  <SelectContent>{PANELS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Batch (optional)</Label>
                <Input placeholder="e.g. Batch 1" value={form.batch} onChange={e => setForm(f => ({ ...f, batch: e.target.value }))} />
              </div>
            </div>
            {/* Preview */}
            <div className="rounded-md border bg-muted/20 px-3 py-2 text-xs space-y-1 text-muted-foreground">
              <p className="font-semibold text-foreground mb-1">Auto-included on this day:</p>
              <div className="flex justify-between"><span>Registration &amp; Counselling</span><span>{COUNSELLING_TIME}</span></div>
              <div className="flex justify-between"><span>Aptitude Test</span><span>{TEST_TIME}</span></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={createSchedule.isPending}>
                {createSchedule.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Day"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── 14-Day Block Create ── */}
      <Dialog open={showBulk} onOpenChange={setShowBulk}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CalendarRange className="h-5 w-5" /> Create Interview Block</DialogTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Creates consecutive interview days from a start date. Each day gets Registration &amp; Counselling (1:00 PM) and aptitude test (2:00 PM) automatically.
            </p>
          </DialogHeader>
          <form onSubmit={handleBulkCreate} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Start Date *</Label>
                <Input type="date" value={bulkForm.startDate} onChange={e => setBulkForm(f => ({ ...f, startDate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Number of Days *</Label>
                <Input
                  type="number" min={1} max={14} value={bulkForm.days}
                  onChange={e => setBulkForm(f => ({ ...f, days: e.target.value }))}
                  placeholder="14"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Interview Time *</Label>
                <Input type="time" value={bulkForm.time} onChange={e => setBulkForm(f => ({ ...f, time: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Panel</Label>
                <Select value={bulkForm.panel} onValueChange={v => setBulkForm(f => ({ ...f, panel: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select panel" /></SelectTrigger>
                  <SelectContent>{PANELS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Venue *</Label>
                <Input placeholder="e.g. Main Hall" value={bulkForm.venue} onChange={e => setBulkForm(f => ({ ...f, venue: e.target.value }))} />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Room (optional)</Label>
                <Input placeholder="e.g. Room 1" value={bulkForm.room} onChange={e => setBulkForm(f => ({ ...f, room: e.target.value }))} />
              </div>
            </div>
            {bulkForm.startDate && bulkForm.days && (
              <div className="rounded-md border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground mb-1">Preview:</p>
                <p>Creates <strong>{Math.max(1, Math.min(14, parseInt(bulkForm.days) || 14))} interview days</strong> starting {new Date(bulkForm.startDate + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
                <p className="mt-0.5">Each day: Registration &amp; Counselling 1:00 PM → Aptitude 2:00 PM → Interview {bulkForm.time || "—"}</p>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowBulk(false)} disabled={bulkCreating}>Cancel</Button>
              <Button type="submit" disabled={bulkCreating}>
                {bulkCreating
                  ? <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Creating…</>
                  : <><CalendarRange className="h-4 w-4 mr-1" /> Create {Math.max(1, Math.min(14, parseInt(bulkForm.days) || 14))} Days</>
                }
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
