import * as React from "react"
import {
  useListSchedules,
  useCreateSchedule,
  useDeleteSchedule,
  useAssignApplicantsToSchedule,
  useListApplicantsForPanelAssignment,
  useBulkAssignPanel,
  getListSchedulesQueryKey,
  getListApplicantsForPanelAssignmentQueryKey,
} from "@workspace/api-client-react/api"
import type { Schedule, PanelAssignmentApplicant } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Plus, Calendar, Clock, MapPin, Users, Trash2, UserPlus,
  Loader2, CheckSquare, Square, Search, BookOpen, FlaskConical,
  CalendarRange, RotateCcw,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"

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
                          Scheduled · {a.interviewDate}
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

// ── Distribute All Dialog ────────────────────────────────────────────────────
function DistributeDialog({
  grouped,
  onClose,
}: {
  grouped: Array<[string, { panelA: Schedule | null; panelB: Schedule | null }]>
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [capacityPerPanel, setCapacityPerPanel] = React.useState(20)
  const [progress, setProgress] = React.useState<{ done: number; total: number; label: string } | null>(null)

  // Fetch all three groups
  const { data: panelAAll = [], isLoading: loadingA } = useListApplicantsForPanelAssignment({ assignedPanel: "Panel A" })
  const { data: panelBAll = [], isLoading: loadingB } = useListApplicantsForPanelAssignment({ assignedPanel: "Panel B" })
  const { data: unassignedAll = [], isLoading: loadingU } = useListApplicantsForPanelAssignment({ assignedPanel: "unassigned" })

  // Already panel-assigned but not yet given a date
  const unscheduledA = panelAAll.filter(a => !a.interviewDate || a.interviewDate.trim() === "")
  const unscheduledB = panelBAll.filter(a => !a.interviewDate || a.interviewDate.trim() === "")

  // Unassigned applicants — auto-split evenly: first half → A, second half → B
  const unassignedNoDate = unassignedAll.filter(a => !a.interviewDate || a.interviewDate.trim() === "")
  const splitMid = Math.ceil(unassignedNoDate.length / 2)
  const autoSplitA = unassignedNoDate.slice(0, splitMid)
  const autoSplitB = unassignedNoDate.slice(splitMid)

  // Combined pools
  const poolA = [...unscheduledA, ...autoSplitA]
  const poolB = [...unscheduledB, ...autoSplitB]

  const panelASchedules = grouped.flatMap(([, { panelA }]) => panelA ? [panelA] : [])
  const panelBSchedules = grouped.flatMap(([, { panelB }]) => panelB ? [panelB] : [])

  const cap = Math.max(1, capacityPerPanel)
  const willAssignA = Math.min(poolA.length, panelASchedules.length * cap)
  const willAssignB = Math.min(poolB.length, panelBSchedules.length * cap)
  const leftoverA   = poolA.length - willAssignA
  const leftoverB   = poolB.length - willAssignB
  const totalAssign = willAssignA + willAssignB

  const assignApplicants = useAssignApplicantsToSchedule({ mutation: {} })
  const bulkAssignPanel  = useBulkAssignPanel({ mutation: {} })

  const handleDistribute = async () => {
    // Step 1: panel-assign the auto-split applicants
    const panelSteps = [
      autoSplitA.length > 0 ? { panel: "Panel A", ids: autoSplitA.map(a => a.id) } : null,
      autoSplitB.length > 0 ? { panel: "Panel B", ids: autoSplitB.map(a => a.id) } : null,
    ].filter(Boolean) as Array<{ panel: string; ids: number[] }>

    // Build schedule slots
    const slots: Array<{ scheduleId: number; ids: number[] }> = []
    for (let i = 0; i < panelASchedules.length; i++) {
      const chunk = poolA.slice(i * cap, (i + 1) * cap).map(a => a.id)
      if (chunk.length === 0) break
      slots.push({ scheduleId: panelASchedules[i].id, ids: chunk })
    }
    for (let i = 0; i < panelBSchedules.length; i++) {
      const chunk = poolB.slice(i * cap, (i + 1) * cap).map(a => a.id)
      if (chunk.length === 0) break
      slots.push({ scheduleId: panelBSchedules[i].id, ids: chunk })
    }

    const totalSteps = panelSteps.length + slots.length
    setProgress({ done: 0, total: totalSteps, label: "Assigning panels…" })

    let done = 0

    // Panel-assign first
    for (const { panel, ids } of panelSteps) {
      try {
        await bulkAssignPanel.mutateAsync({ data: { applicantIds: ids, panel } })
      } catch {}
      done++
      setProgress({ done, total: totalSteps, label: "Assigning panels…" })
    }

    // Then fill schedule slots
    setProgress(p => p ? { ...p, label: "Filling schedule slots…" } : null)
    let succeeded = 0
    for (const { scheduleId, ids } of slots) {
      try {
        await assignApplicants.mutateAsync({ id: scheduleId, data: { applicantIds: ids, autoAssign: false } })
        succeeded++
      } catch {}
      done++
      setProgress({ done, total: totalSteps, label: "Filling schedule slots…" })
    }

    queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() })
    queryClient.invalidateQueries({ queryKey: getListApplicantsForPanelAssignmentQueryKey() })
    toast({
      title: "Distribution complete",
      description: `${totalAssign} applicants assigned across ${succeeded} schedule slots.`,
    })
    onClose()
  }

  const isLoading = loadingA || loadingB || loadingU
  const isRunning = progress !== null

  const StatRow = ({ label, a, b, highlight }: { label: string; a: number | string; b: number | string; highlight?: boolean }) => (
    <div className={`grid grid-cols-3 gap-2 py-2 text-sm ${highlight ? "font-semibold" : ""}`}>
      <span className="text-muted-foreground">{label}</span>
      <span className="text-center text-blue-700">{a}</span>
      <span className="text-center text-violet-700">{b}</span>
    </div>
  )

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" /> Distribute Applicants
        </DialogTitle>
        <p className="text-sm text-muted-foreground mt-1">
          Automatically fill every day's Panel A and Panel B slots in date order.
          Unassigned applicants are split evenly between panels.
        </p>
      </DialogHeader>

      <div className="space-y-5 py-1">
        {/* Capacity input */}
        <div className="flex items-center gap-4">
          <Label className="shrink-0">Applicants per panel per day</Label>
          <Input
            type="number" min={1} max={200}
            value={capacityPerPanel}
            onChange={e => setCapacityPerPanel(Math.max(1, parseInt(e.target.value) || 1))}
            className="w-24"
            disabled={isRunning}
          />
          <span className="text-sm text-muted-foreground">= <strong>{cap * 2}</strong> per day total</span>
        </div>

        {/* Summary table */}
        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : (
          <div className="border rounded-lg overflow-hidden">
            {/* Header */}
            <div className="grid grid-cols-3 gap-2 px-3 py-2 bg-muted/40 text-xs font-semibold uppercase tracking-wide">
              <span></span>
              <span className="text-center text-blue-700">Panel A</span>
              <span className="text-center text-violet-700">Panel B</span>
            </div>
            <div className="px-3 divide-y">
              {unassignedNoDate.length > 0 && (
                <StatRow label="Auto-split (unassigned)" a={autoSplitA.length} b={autoSplitB.length} />
              )}
              <StatRow label="Already panel-assigned" a={unscheduledA.length} b={unscheduledB.length} />
              <StatRow label="Total pool" a={poolA.length} b={poolB.length} />
              <StatRow label="Available day slots" a={panelASchedules.length} b={panelBSchedules.length} />
              <StatRow label="Capacity per day" a={cap} b={cap} />
              <StatRow label="Will be assigned" a={willAssignA} b={willAssignB} highlight />
              {(leftoverA > 0 || leftoverB > 0) && (
                <StatRow
                  label="Remaining after"
                  a={leftoverA > 0 ? `${leftoverA} leftover` : "✓ all fit"}
                  b={leftoverB > 0 ? `${leftoverB} leftover` : "✓ all fit"}
                />
              )}
            </div>
            {/* Total bar */}
            <div className="bg-primary/5 border-t px-3 py-2.5 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total applicants to assign</span>
              <span className="text-xl font-black text-primary">{totalAssign}</span>
            </div>
          </div>
        )}

        {/* Progress bar */}
        {isRunning && progress && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{progress.label}</span>
              <span>{progress.done} / {progress.total} steps</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all"
                style={{ width: `${(progress.done / progress.total) * 100}%` }}
              />
            </div>
          </div>
        )}

        {totalAssign === 0 && !isLoading && (
          <p className="text-sm text-center text-muted-foreground py-2">
            {poolA.length === 0 && poolB.length === 0
              ? "All applicants are already scheduled."
              : "No schedule slots available. Create a 14-day block first."}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={isRunning}>Cancel</Button>
        <Button
          onClick={handleDistribute}
          disabled={isLoading || isRunning || totalAssign === 0}
        >
          {isRunning
            ? <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Distributing…</>
            : <>Distribute {totalAssign} Applicants</>}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

// ── Panel slot inside a day row ───────────────────────────────────────────────
function PanelSlot({
  label, schedule, onAssign, onDelete, isDeleting, selected, onToggle,
}: {
  label: string
  schedule: Schedule | null
  onAssign: (s: Schedule) => void
  onDelete: (s: Schedule) => void
  isDeleting: boolean
  selected: boolean
  onToggle: (id: number) => void
}) {
  const colour = label === "Panel A"
    ? { bg: "bg-blue-50", border: "border-blue-200", text: "text-blue-700", badge: "bg-blue-100 text-blue-700 border-blue-200" }
    : { bg: "bg-violet-50", border: "border-violet-200", text: "text-violet-700", badge: "bg-violet-100 text-violet-700 border-violet-200" }

  if (!schedule) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 p-6 ${colour.bg} text-center`}>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${colour.badge}`}>{label}</span>
        <p className="text-sm text-muted-foreground">Not created</p>
      </div>
    )
  }

  const count = schedule.applicantCount ?? 0

  return (
    <div className={`p-4 ${colour.bg} ${selected ? "ring-2 ring-inset ring-primary" : ""}`}>
      {/* Panel badge + checkbox + count */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <button onClick={() => onToggle(schedule.id)} className="flex items-center justify-center text-muted-foreground hover:text-primary transition-colors">
            {selected
              ? <CheckSquare className="h-4 w-4 text-primary" />
              : <Square className="h-4 w-4" />}
          </button>
          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${colour.badge}`}>{label}</span>
        </div>
        <span className={`text-2xl font-black ${colour.text}`}>{count} <span className="text-sm font-normal text-muted-foreground">applicants</span></span>
      </div>

      {/* Day details */}
      <div className="space-y-1 text-xs text-muted-foreground mb-3">
        <div className="flex items-center gap-1.5"><Clock className="h-3 w-3" /> Interview: <span className="font-semibold text-foreground">{schedule.time}</span></div>
        <div className="flex items-center gap-1.5"><MapPin className="h-3 w-3" /> {schedule.venue}{schedule.room ? ` · Room ${schedule.room}` : ""}</div>
      </div>

      {/* Timetable */}
      <div className="rounded border bg-white/60 px-2.5 py-2 text-xs mb-3 space-y-1">
        <div className="flex justify-between text-muted-foreground">
          <span className="flex items-center gap-1"><BookOpen className="h-3 w-3 text-amber-500" /> Counselling</span>
          <span className="font-semibold text-foreground">{COUNSELLING_TIME}</span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span className="flex items-center gap-1"><FlaskConical className="h-3 w-3 text-indigo-500" /> Aptitude Test</span>
          <span className="font-semibold text-foreground">{TEST_TIME}</span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span className="flex items-center gap-1"><Users className="h-3 w-3 text-primary" /> Interview</span>
          <span className="font-semibold text-foreground">{schedule.time}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="flex-1 flex items-center gap-1.5 bg-white/70 hover:bg-white" onClick={() => onAssign(schedule)}>
          <UserPlus className="h-3.5 w-3.5" /> Assign Applicants
        </Button>
        <Button
          variant="ghost" size="icon"
          className="shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10"
          disabled={isDeleting}
          onClick={() => onDelete(schedule)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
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
    name: "", interviewDate: "", venue: "", time: "", room: "", batch: "",
  })

  // 14-day bulk create form — always creates BOTH Panel A and Panel B per day
  const [showBulk, setShowBulk] = React.useState(false)
  const [bulkForm, setBulkForm] = React.useState({
    startDate: "", days: "14", venue: "", time: "", room: "",
  })
  const [bulkCreating, setBulkCreating] = React.useState(false)

  const [assignSchedule, setAssignSchedule] = React.useState<Schedule | null>(null)
  const [showDistribute, setShowDistribute] = React.useState(false)
  const [clearingAssignments, setClearingAssignments] = React.useState(false)

  const handleClearAssignments = async () => {
    if (!confirm("This will remove all interview dates and panel assignments from every applicant. They will appear as unscheduled again. Are you sure?")) return
    setClearingAssignments(true)
    try {
      const token = localStorage.getItem("ams_token")
      const res = await fetch("/api/schedules/assignments", {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error("Failed")
      queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() })
      queryClient.invalidateQueries({ queryKey: getListApplicantsForPanelAssignmentQueryKey() })
      toast({ title: "Assignments cleared", description: "All applicants are now unscheduled. You can redistribute fresh." })
    } catch {
      toast({ variant: "destructive", title: "Error", description: "Failed to clear assignments." })
    } finally {
      setClearingAssignments(false)
    }
  }

  // Multi-select
  const [selected, setSelected] = React.useState<Set<number>>(new Set())
  const [showBulkConfirm, setShowBulkConfirm] = React.useState(false)

  const toggleOne = (id: number) =>
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  const createSchedule = useCreateSchedule({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() })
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
    createSchedule.mutate(
      { data: { ...form, type: "interview" } },
      { onSuccess: () => { setShowCreate(false); setForm({ name: "", interviewDate: "", venue: "", time: "", room: "", batch: "" }); toast({ title: "Schedule created" }) } }
    )
  }

  // Bulk create: for each day, create Panel A entry + Panel B entry
  const handleBulkCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const days = Math.max(1, Math.min(14, parseInt(bulkForm.days) || 14))
    if (!bulkForm.startDate || !bulkForm.venue || !bulkForm.time) {
      toast({ variant: "destructive", title: "Fill in all required fields" }); return
    }
    setBulkCreating(true)
    const [y, m, d] = bulkForm.startDate.split("-").map(Number)
    let created = 0
    let interviewDay = 0  // counts Mon–Fri days only
    let calOffset = 0     // walks through calendar days
    while (interviewDay < days) {
      const dt = new Date(y, m - 1, d + calOffset)
      calOffset++
      const dow = dt.getDay() // 0=Sun, 6=Sat
      if (dow === 0 || dow === 6) continue  // skip weekends
      interviewDay++
      const dateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`
      const displayDate = dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
      for (const panel of ["Panel A", "Panel B"]) {
        try {
          await createSchedule.mutateAsync({
            data: {
              type: "interview",
              name: `Interview Day ${interviewDay} — ${displayDate} — ${panel}`,
              interviewDate: dateStr,
              venue: bulkForm.venue,
              time: bulkForm.time,
              panel,
              room: bulkForm.room || undefined,
            },
          })
          created++
        } catch {}
      }
    }
    setBulkCreating(false)
    setShowBulk(false)
    setBulkForm({ startDate: "", days: "14", venue: "", time: "", room: "" })
    queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() })
    toast({ title: `${days} day${days !== 1 ? "s" : ""} created`, description: `${created} schedule slots (Panel A + Panel B × ${days} days)` })
  }

  const handleDelete = (schedule: Schedule) => {
    if (!confirm(`Delete "${schedule.name}"? Assigned applicants will be unscheduled.`)) return
    deleteSchedule.mutate({ id: schedule.id })
    setSelected(prev => { const n = new Set(prev); n.delete(schedule.id); return n })
  }

  const handleBulkDelete = async () => {
    setShowBulkConfirm(false)
    const ids = [...selected]
    let deleted = 0
    for (const id of ids) {
      try { await deleteSchedule.mutateAsync({ id }); deleted++ } catch {}
    }
    setSelected(new Set())
    toast({ title: `${deleted} schedule${deleted !== 1 ? "s" : ""} deleted` })
  }

  // Only interview-type schedules
  const visibleSchedules = (schedules ?? []).filter(s => (s.type ?? "interview") === "interview")

  // Group by date → { panelA, panelB, others }
  const grouped = React.useMemo(() => {
    const map = new Map<string, { panelA: Schedule | null; panelB: Schedule | null }>()
    for (const s of visibleSchedules) {
      const date = s.interviewDate
      if (!map.has(date)) map.set(date, { panelA: null, panelB: null })
      const entry = map.get(date)!
      if (s.panel === "Panel A") entry.panelA = s
      else if (s.panel === "Panel B") entry.panelB = s
      else if (!entry.panelA) entry.panelA = s   // unassigned fallback
      else entry.panelB = s
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [visibleSchedules])

  const formatDate = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number)
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Interview Schedules</h1>
          <p className="text-muted-foreground mt-1">
            Each day has a <strong>Panel A</strong> and <strong>Panel B</strong> slot. Assign applicants to each panel separately.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {visibleSchedules.length > 0 && (
            <Button variant="outline" size="sm" className="flex items-center gap-1.5 text-xs h-8"
              onClick={() => {
                const allIds = visibleSchedules.map(s => s.id)
                const allSelected = allIds.every(id => selected.has(id))
                setSelected(allSelected ? new Set() : new Set(allIds))
              }}>
              {visibleSchedules.every(s => selected.has(s.id))
                ? <><CheckSquare className="h-3.5 w-3.5 text-primary" /> Deselect All</>
                : <><Square className="h-3.5 w-3.5" /> Select All</>}
            </Button>
          )}
          {grouped.length > 0 && (
            <>
              <Button
                variant="outline"
                className="flex items-center gap-2 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                onClick={handleClearAssignments}
                disabled={clearingAssignments}
              >
                {clearingAssignments
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <RotateCcw className="h-4 w-4" />}
                Clear Assignments
              </Button>
              <Button variant="secondary" className="flex items-center gap-2" onClick={() => setShowDistribute(true)}>
                <Users className="h-4 w-4" /> Distribute All Applicants
              </Button>
            </>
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
          <span className="text-sm font-semibold text-destructive">{selected.size} slot{selected.size !== 1 ? "s" : ""} selected</span>
          <Button size="sm" variant="destructive" className="h-7 text-xs flex items-center gap-1.5"
            onClick={() => setShowBulkConfirm(true)} disabled={deleteSchedule.isPending}>
            <Trash2 className="h-3.5 w-3.5" /> Delete Selected
          </Button>
          <Button size="sm" variant="ghost" className="h-7 text-xs ml-auto" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        </div>
      )}

      {/* Day groups */}
      <div className="space-y-4">
        {grouped.map(([date, { panelA, panelB }], dayIndex) => {
          const totalCount = (panelA?.applicantCount ?? 0) + (panelB?.applicantCount ?? 0)
          return (
            <div key={date} className="border rounded-xl overflow-hidden shadow-sm">
              {/* Day header */}
              <div className="bg-muted/40 border-b px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold h-6 px-2.5">
                    Day {dayIndex + 1}
                  </span>
                  <span className="font-semibold text-sm flex items-center gap-1.5 text-foreground">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    {formatDate(date)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    <strong className="text-foreground">{totalCount}</strong> total applicants
                  </span>
                </div>
              </div>

              {/* Panel A + Panel B side by side */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x">
                <PanelSlot
                  label="Panel A"
                  schedule={panelA}
                  onAssign={setAssignSchedule}
                  onDelete={handleDelete}
                  isDeleting={deleteSchedule.isPending}
                  selected={!!panelA && selected.has(panelA.id)}
                  onToggle={toggleOne}
                />
                <PanelSlot
                  label="Panel B"
                  schedule={panelB}
                  onAssign={setAssignSchedule}
                  onDelete={handleDelete}
                  isDeleting={deleteSchedule.isPending}
                  selected={!!panelB && selected.has(panelB.id)}
                  onToggle={toggleOne}
                />
              </div>
            </div>
          )
        })}

        {grouped.length === 0 && (
          <div className="py-16 text-center border-2 border-dashed rounded-xl bg-muted/5">
            <Calendar className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-medium">No interview days yet</h3>
            <p className="text-muted-foreground mt-1 mb-5">Create a 14-day block to generate Panel A &amp; Panel B slots for every day at once.</p>
            <div className="flex justify-center gap-3">
              <Button variant="outline" onClick={() => setShowBulk(true)}><CalendarRange className="h-4 w-4 mr-2" /> 14-Day Block</Button>
              <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-2" /> Single Day</Button>
            </div>
          </div>
        )}
      </div>

      {/* ── Single Day Create ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Plus className="h-5 w-5" /> Add Interview Day</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label>Schedule Name *</Label>
                <Input placeholder="e.g. Interview Day 1 — Panel A" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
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
            </div>
            <div className="rounded-md border bg-muted/20 px-3 py-2 text-xs space-y-1 text-muted-foreground">
              <p className="font-semibold text-foreground mb-1">Auto-included:</p>
              <div className="flex justify-between"><span>Registration &amp; Counselling</span><span>{COUNSELLING_TIME}</span></div>
              <div className="flex justify-between"><span>Aptitude Test</span><span>{TEST_TIME}</span></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={createSchedule.isPending}>
                {createSchedule.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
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
              Creates <strong>Panel A + Panel B</strong> for every day automatically. Each day also gets Registration &amp; Counselling (1:00 PM) and Aptitude Test (2:00 PM).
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
                <Label>Room (optional)</Label>
                <Input placeholder="e.g. Room 1" value={bulkForm.room} onChange={e => setBulkForm(f => ({ ...f, room: e.target.value }))} />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Venue *</Label>
                <Input placeholder="e.g. Main Hall" value={bulkForm.venue} onChange={e => setBulkForm(f => ({ ...f, venue: e.target.value }))} />
              </div>
            </div>
            {bulkForm.startDate && bulkForm.days && (
              <div className="rounded-md border bg-muted/20 px-3 py-2 text-xs text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground">Preview:</p>
                <p>
                  Creates <strong>{Math.max(1, Math.min(14, parseInt(bulkForm.days) || 14))} days</strong> × <strong>2 panels</strong> = <strong>{Math.max(1, Math.min(14, parseInt(bulkForm.days) || 14)) * 2} schedule slots</strong>
                </p>
                <p>Starting {new Date(bulkForm.startDate + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
                <p>Each day: Counselling {COUNSELLING_TIME} → Aptitude {TEST_TIME} → Interview {bulkForm.time || "—"}</p>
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

      {/* ── Distribute Dialog ── */}
      <Dialog open={showDistribute} onOpenChange={v => { if (!v) setShowDistribute(false) }}>
        {showDistribute && (
          <DistributeDialog grouped={grouped} onClose={() => setShowDistribute(false)} />
        )}
      </Dialog>

      {/* ── Bulk Delete Confirm ── */}
      <Dialog open={showBulkConfirm} onOpenChange={setShowBulkConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <Trash2 className="h-5 w-5" /> Delete {selected.size} Schedule{selected.size !== 1 ? "s" : ""}?
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will permanently delete {selected.size} schedule slot{selected.size !== 1 ? "s" : ""}. Applicants assigned to these slots will be unscheduled. This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleBulkDelete} disabled={deleteSchedule.isPending}>
              {deleteSchedule.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : `Delete ${selected.size}`}
            </Button>
          </DialogFooter>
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
