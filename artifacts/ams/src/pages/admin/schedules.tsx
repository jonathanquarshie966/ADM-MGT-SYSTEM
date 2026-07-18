import * as React from "react"
import { useListSchedules, useCreateSchedule, useDeleteSchedule } from "@workspace/api-client-react/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Calendar, Clock, MapPin, Users, Trash2, Edit } from "lucide-react"

export default function SchedulesPage() {
  const { data: schedules, refetch } = useListSchedules()
  const deleteSchedule = useDeleteSchedule({ onSuccess: () => refetch() })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Interview Schedules</h1>
          <p className="text-muted-foreground mt-1">Manage interview batches, panels, and venues.</p>
        </div>
        <Button className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Create Schedule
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
                  <span className="font-medium text-right">{schedule.venue}<br/><span className="text-xs text-muted-foreground">Room: {schedule.room || "N/A"}</span></span>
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
                <Button variant="outline" size="sm" className="w-full">
                  Manage Applicants
                </Button>
                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => {
                  if(confirm("Delete this schedule?")) deleteSchedule.mutate({ id: schedule.id })
                }}>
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
            <Button>Create Schedule</Button>
          </div>
        )}
      </div>
    </div>
  )
}
