import * as React from "react"
import { useGetReportSummary, useGetProgrammeDistribution, useGetGenderDistribution } from "@workspace/api-client-react/api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts"
import { Download, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function ReportsPage() {
  const { data: summary } = useGetReportSummary()
  const { data: programmeDist } = useGetProgrammeDistribution()
  const { data: genderDist } = useGetGenderDistribution()

  const COLORS = ['hsl(138 56% 23%)', 'hsl(122 39% 49%)', 'hsl(138 40% 30%)'];

  if (!summary) return <div className="p-8 flex justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div></div>

  const attendanceData = [
    { name: "Attended", value: summary.interviewAttendance?.attended ?? 0 },
    { name: "Absent", value: summary.interviewAttendance?.absent ?? 0 }
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics & Reports</h1>
          <p className="text-muted-foreground mt-1">Deep dive into the admissions cycle metrics.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" /> Download Excel
          </Button>
          <Button className="gap-2">
            <FileText className="h-4 w-4" /> Generate PDF
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border-border/50 shadow-sm md:col-span-2">
          <CardHeader>
            <CardTitle>Average Scores Breakdown</CardTitle>
            <CardDescription>Performance across different assessment stages</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-primary/5 rounded-lg p-6 border text-center">
                <p className="text-sm font-medium text-muted-foreground mb-2 uppercase tracking-wider">Aptitude Avg</p>
                <p className="text-3xl font-bold text-primary">{summary.averageScores.aptitude?.toFixed(1) || "-"}</p>
                <p className="text-xs text-muted-foreground mt-1">out of 50</p>
              </div>
              <div className="bg-primary/5 rounded-lg p-6 border text-center">
                <p className="text-sm font-medium text-muted-foreground mb-2 uppercase tracking-wider">Interview Avg</p>
                <p className="text-3xl font-bold text-primary">{summary.averageScores.interview?.toFixed(1) || "-"}</p>
                <p className="text-xs text-muted-foreground mt-1">out of 50</p>
              </div>
              <div className="bg-primary border-primary rounded-lg p-6 text-primary-foreground text-center shadow-md">
                <p className="text-sm font-medium text-primary-foreground/80 mb-2 uppercase tracking-wider">Overall Avg</p>
                <p className="text-3xl font-bold">{summary.averageScores.overall?.toFixed(1) || "-"}</p>
                <p className="text-xs text-primary-foreground/80 mt-1">out of 100</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardHeader>
            <CardTitle>Key Metrics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center pb-2 border-b">
              <span className="text-sm text-muted-foreground">Top Candidates (&#62;80%)</span>
              <span className="font-bold text-lg">{summary.topCandidates}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b">
              <span className="text-sm text-muted-foreground">Temporary Admissions</span>
              <span className="font-bold text-lg text-emerald-600">{summary.temporaryAdmissions}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b">
              <span className="text-sm text-muted-foreground">Pending Interviews</span>
              <span className="font-bold text-lg text-amber-600">{summary.pendingInterviews}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Interview Completion</span>
              <span className="font-bold text-lg text-blue-600">
                {(summary.interviewAttendance?.scheduled ?? 0) > 0
                  ? Math.round(((summary.interviewAttendance?.attended ?? 0) / (summary.interviewAttendance?.scheduled ?? 1)) * 100)
                  : 0}%
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardHeader>
            <CardTitle>Interview Attendance</CardTitle>
          </CardHeader>
          <CardContent>
             <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={attendanceData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    <Cell fill="hsl(138 56% 23%)" />
                    <Cell fill="hsl(0 84% 60%)" />
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px' }}/>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm md:col-span-2">
          <CardHeader>
            <CardTitle>Programme Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={programmeDist} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="programme" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{fill: 'hsl(var(--muted))'}} contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px' }}/>
                  <Bar dataKey="count" name="Applicants" fill="hsl(122 39% 49%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

      </div>
    </div>
  )
}
