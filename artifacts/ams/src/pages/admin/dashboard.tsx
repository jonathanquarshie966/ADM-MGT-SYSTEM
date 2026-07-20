import { useAuth } from "@/hooks/use-auth"
import { useGetDashboardStats, useGetProgrammeDistribution, useGetGenderDistribution, useGetDailyProgress, useGetMeritDistribution } from "@workspace/api-client-react/api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area
} from "recharts"
import { Users, Clock, CheckCircle2, UserCheck, ShieldCheck, Mail, ArrowUpRight } from "lucide-react"

export default function AdminDashboard() {
  const { user } = useAuth()
  const { data: stats } = useGetDashboardStats()
  const { data: programmeDist } = useGetProgrammeDistribution()
  const { data: genderDist } = useGetGenderDistribution()
  const { data: dailyProgress } = useGetDailyProgress()
  const { data: meritDist } = useGetMeritDistribution()

  const COLORS = ['hsl(138 56% 23%)', 'hsl(122 39% 49%)', 'hsl(138 40% 30%)', 'hsl(138 20% 70%)'];
  
  if (!stats) return <div className="p-8 flex justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div></div>

  const statCards = [
    { title: "Total Applicants", value: stats.totalApplicants, icon: Users, color: "text-blue-500", bg: "bg-blue-50" },
    { title: "Pending Interviews", value: stats.pendingInterviews, icon: Clock, color: "text-amber-500", bg: "bg-amber-50" },
    { title: "Interviewed", value: stats.interviewed, icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-50" },
    { title: "Shortlisted", value: stats.shortlisted, icon: ArrowUpRight, color: "text-indigo-500", bg: "bg-indigo-50" },
    { title: "Verified", value: stats.verified, icon: ShieldCheck, color: "text-purple-500", bg: "bg-purple-50" },
    { title: "Admissions", value: stats.temporaryAdmission, icon: UserCheck, color: "text-green-500", bg: "bg-green-50" },
    { title: "SMS Sent", value: stats.smsSent, icon: Mail, color: "text-slate-500", bg: "bg-slate-50" },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard Overview</h1>
        <p className="text-muted-foreground mt-1">Welcome back, {user?.name}. Here's the latest from the admissions cycle.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 md:gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7">
        {statCards.map((card, i) => (
          <Card key={i} className="border-border/50 shadow-sm">
            <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-2">
              <div className={`p-3 rounded-full ${card.bg}`}>
                <card.icon className={`h-5 w-5 ${card.color}`} />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">{card.title}</p>
                <p className="text-2xl font-bold">{card.value.toLocaleString()}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Daily Progress */}
        <Card className="col-span-2 border-border/50 shadow-sm">
          <CardHeader>
            <CardTitle>Interview Progress</CardTitle>
            <CardDescription>Scheduled vs Attended across the timeline</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyProgress} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorScheduled" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(138 20% 88%)" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="hsl(138 20% 88%)" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorInterviewed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(138 56% 23%)" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="hsl(138 56% 23%)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))' }}
                  />
                  <Area type="monotone" dataKey="scheduled" name="Scheduled" stroke="hsl(138 30% 60%)" fillOpacity={1} fill="url(#colorScheduled)" />
                  <Area type="monotone" dataKey="interviewed" name="Interviewed" stroke="hsl(138 56% 23%)" fillOpacity={1} fill="url(#colorInterviewed)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Programme Distribution */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader>
            <CardTitle>Programme Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={programmeDist} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="hsl(var(--border))" />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis dataKey="programme" type="category" width={120} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{fill: 'hsl(var(--muted))'}} contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))' }}/>
                  <Bar dataKey="count" name="Applicants" fill="hsl(122 39% 49%)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Gender Distribution */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader>
            <CardTitle>Gender Split</CardTitle>
          </CardHeader>
          <CardContent className="flex justify-center items-center">
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={genderDist}
                    cx="50%"
                    cy="50%"
                    innerRadius={80}
                    outerRadius={110}
                    paddingAngle={5}
                    dataKey="count"
                    nameKey="gender"
                  >
                    {genderDist?.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))' }}/>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
