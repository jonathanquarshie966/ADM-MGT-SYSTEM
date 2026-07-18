import * as React from "react"
import { useListSchedules, useCreateSchedule, useDeleteSchedule, useAssignApplicantsToSchedule, useListApplicants, getListSchedulesQueryKey } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Plus, Calendar, Clock, MapPin, Users, Trash2, UserPlus, Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

const PANELS = [
  { value: "Panel A", label: "Panel A (interviewer_a)" },
  { value: "Panel B", label: "Panel B (interviewer_b)" },
  { value: "Panel C", label: "Panel C (interviewer_c)" },
]

export default function SchedulesPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const { data: schedules } = useListSchedules()

  // Create dialog state
  const [showCreate, setShowCreate] = React.useState(false)
  const [form, setForm] = React.useState({ name: "", interviewDate: "", venue: "", time: "", panel: "", room: "", batch: "" })

  // Manage Applicants dialog state
  const [assignScheduleId, setAssignScheduleId] = React.useState<number | null>(null)
  const [autoAssign, setAutoAssign] = React.useState(false)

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

  const assignApplicants = useAssignApplicantsToSchedule({
    mutation: {
      onSuccess: (data: any) => {
        queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() })
        setAssignScheduleId(null)
        toast({ title: "Applicants assigned", description: data?.message })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error }),
    },
  })

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.interviewDate || !form.venue || !form.time) {
      toast({ variant: "destructive", title: "Fill in all required fields" })
      return
    }
    createSchedule.mutate({ data: form })
  }

  const handleAssign = () => {
    if (!assignScheduleId) return
    assignApplicants.mutate({ id: assignScheduleId, data: { applicantIds: [], autoAssign: true } })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Interview Schedules</h1>
          <p className="text-muted-foreground mt-1">Manage interview batches, panels, and venues.</p>
        </div>
        <Button className="flex items-center gap-2" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" /> Create Schedule
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {schedules?.map((schedule) => (
          <Card key={schedule.id} className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="pb-3 flex flex-row items-start justify-between bg-muted/20 border-b">
              <div>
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
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> Panel</span>
                  <span className="font-medium">{schedule.panel || "Unassigned"}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> Applicants</span>
                  <span className="font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full">{schedule.applicantCount || 0}</span>
                </div>
              </div>
              <div className="mt-6 flex gap-2">
                <Button variant="outline" size="sm" className="w-full flex items-center gap-2" onClick={() => setAssignScheduleId(schedule.id)}>
                  <UserPlus className="h-4 w-4" /> Assign Applicants
                </Button>
                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => { if (confirm("Delete this schedule?")) deleteSchedule.mutate({ id: schedule.id }) }}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        {schedules?.length === 0 && (
          <div className="col-span-full py-12 text-center border-2 border-dashed rounded-lg bg-muted/5">
            <Calendar className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground">No schedules yet</h3>
            <p className="text-muted-foreground mt-1 mb-4">Create your first interview schedule batch.</p>
            <Button onClick={() => setShowCreate(true)}>Create Schedule</Button>
          </div>
        )}
      </div>

      {/* ── Create Schedule Dialog ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Interview Schedule</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label>Schedule Name *</Label>
                <Input placeholder="e.g. Batch A — Morning" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Interview Date *</Label>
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
              <div className="space-y-1.5">
                <Label>Panel</Label>
                <Select value={form.panel} onValueChange={v => setForm(f => ({ ...f, panel: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select panel" /></SelectTrigger>
                  <SelectContent>
                    {PANELS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Batch (optional)</Label>
                <Input placeholder="e.g. Batch 1" value={form.batch} onChange={e => setForm(f => ({ ...f, batch: e.target.value }))} />
              </div>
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
      <Dialog open={assignScheduleId !== null} onOpenChange={() => setAssignScheduleId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign Applicants</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <p className="text-sm text-muted-foreground">
              Auto-assign will move all <strong>unscheduled applicants</strong> into this schedule batch.
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
              This will overwrite any existing schedule assignment for unscheduled applicants.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignScheduleId(null)}>Cancel</Button>
            <Button onClick={handleAssign} disabled={assignApplicants.isPending}>
              {assignApplicants.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Auto-Assign All Unscheduled"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
