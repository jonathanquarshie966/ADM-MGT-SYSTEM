import * as React from "react"
import { useAuth } from "@/hooks/use-auth"
import { useGetMyAssignedApplicants, useGetScoreLockStatus } from "@workspace/api-client-react/api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Users, CheckCircle2, AlertCircle, Lock } from "lucide-react"

export default function InterviewerDashboard() {
  const { user } = useAuth()
  const { data: applicants } = useGetMyAssignedApplicants()
  const { data: lockStatus } = useGetScoreLockStatus()

  if (!applicants) return <div className="p-8 flex justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div></div>

  const totalAssigned = applicants.length
  const totalScored = applicants.filter(a => a.hasScore).length
  const remaining = totalAssigned - totalScored

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Interviewer Dashboard</h1>
        <p className="text-muted-foreground mt-1">Welcome, {user?.name}. Here is your scoring summary.</p>
      </div>

      {lockStatus?.locked && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive p-4 rounded-lg flex items-center gap-3">
          <Lock className="h-5 w-5" />
          <div>
            <p className="font-semibold text-sm">Scores are currently locked</p>
            <p className="text-xs mt-1">You cannot modify scores. Contact the administrator to unlock.</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-border/50 shadow-sm">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-4 rounded-full bg-blue-50 text-blue-600">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Total Assigned</p>
              <p className="text-3xl font-bold">{totalAssigned}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-4 rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Scored</p>
              <p className="text-3xl font-bold">{totalScored}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-4 rounded-full bg-amber-50 text-amber-600">
              <AlertCircle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Remaining</p>
              <p className="text-3xl font-bold">{remaining}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/50 shadow-sm mt-8">
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>Your latest score entries will appear here.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            No recent activity to display.
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
