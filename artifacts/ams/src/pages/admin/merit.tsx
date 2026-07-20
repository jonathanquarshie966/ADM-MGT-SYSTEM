import * as React from "react"
import { useGetMeritList } from "@workspace/api-client-react/api"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Download, FileText, Trophy, Loader2 } from "lucide-react"

export default function MeritListPage() {
  const [programme, setProgramme] = React.useState<string>("all")
  const [gender, setGender] = React.useState<string>("all")

  const { data, isLoading } = useGetMeritList({
    query: {
      programme: programme !== "all" ? programme : undefined,
      gender: gender !== "all" ? gender : undefined
    }
  }, {
    query: { keepPreviousData: true }
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Merit List</h1>
          <p className="text-muted-foreground mt-1">Final rankings combining aptitude and interview scores.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" /> CSV
          </Button>
          <Button className="gap-2">
            <FileText className="h-4 w-4" /> PDF Report
          </Button>
        </div>
      </div>

      <div className="bg-card border rounded-lg shadow-sm">
        <div className="p-4 border-b flex flex-col sm:flex-row gap-4 items-center bg-muted/20">
          <Select value={programme} onValueChange={setProgramme}>
            <SelectTrigger className="w-[250px] bg-background">
              <SelectValue placeholder="All Programmes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Programmes</SelectItem>
              <SelectItem value="Registered General Nursing">Registered General Nursing</SelectItem>
              <SelectItem value="Registered Public Health Nursing">Registered Public Health Nursing</SelectItem>
              <SelectItem value="Registered Midwifery">Registered Midwifery</SelectItem>
              <SelectItem value="Registered Nurse Assistant Preventive">Registered Nurse Assistant Preventive</SelectItem>
              <SelectItem value="Certificate in Nursing">Certificate in Nursing</SelectItem>
            </SelectContent>
          </Select>

          <Select value={gender} onValueChange={setGender}>
            <SelectTrigger className="w-[180px] bg-background">
              <SelectValue placeholder="All Genders" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Genders</SelectItem>
              <SelectItem value="Male">Male</SelectItem>
              <SelectItem value="Female">Female</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="relative min-h-[400px]">
          {isLoading && (
            <div className="absolute inset-0 z-10 bg-background/50 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          )}

          <div className="overflow-x-auto"><Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-16 text-center">Rank</TableHead>
                <TableHead>Applicant</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead className="text-right">Aptitude (50)</TableHead>
                <TableHead className="text-right">Interview (50)</TableHead>
                <TableHead className="text-right font-bold text-primary">Final Score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                    No candidates found for the selected criteria.
                  </TableCell>
                </TableRow>
              ) : (
                data?.map((entry) => (
                  <TableRow key={entry.applicantId} className={entry.rank <= 3 ? "bg-amber-50/30" : ""}>
                    <TableCell className="text-center font-bold">
                      {entry.rank === 1 && <Trophy className="h-5 w-5 mx-auto text-amber-500" />}
                      {entry.rank === 2 && <Trophy className="h-5 w-5 mx-auto text-slate-400" />}
                      {entry.rank === 3 && <Trophy className="h-5 w-5 mx-auto text-amber-700" />}
                      {entry.rank > 3 && entry.rank}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{entry.surname}, {entry.firstName}</div>
                      <div className="text-xs font-mono text-muted-foreground">{entry.mohPin}</div>
                    </TableCell>
                    <TableCell>{entry.programme}</TableCell>
                    <TableCell className="text-right font-mono">{entry.aptitudeScore?.toFixed(1) || '-'}</TableCell>
                    <TableCell className="text-right font-mono">{entry.averageInterviewScore?.toFixed(1) || '-'}</TableCell>
                    <TableCell className="text-right font-mono font-bold text-lg text-primary">{entry.finalScore != null ? entry.finalScore.toFixed(1) : '-'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table></div>
        </div>
      </div>
    </div>
  )
}
