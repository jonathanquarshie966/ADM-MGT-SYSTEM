import * as React from "react"
import { Card, CardContent } from "@/components/ui/card"
import { BookOpen, CalendarDays } from "lucide-react"

export default function AssessmentSettingsPage() {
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
    </div>
  )
}
