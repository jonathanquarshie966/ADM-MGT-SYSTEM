import * as React from "react"
import {
  useListApplicants,
  useGetAllScoresSummary,
  getListApplicantsQueryKey,
  getGetAllScoresSummaryQueryKey,
} from "@workspace/api-client-react/api"
import type { ApplicantPanelScore } from "@workspace/api-client-react/api"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { useQueryClient } from "@tanstack/react-query"
import { ChevronLeft, ChevronRight } from "lucide-react"

export default function InterviewScoresPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = React.useState(1)

  const { data: applicants } = useListApplicants({ page, limit: 10 })
  const { data: allScores } = useGetAllScoresSummary()

  const scoreMap = React.useMemo(() => {
    const m = new Map<number, ApplicantPanelScore>()
    allScores?.forEach((s) => m.set(s.applicantId, s))
    return m
  }, [allScores])

  function scoreCell(val: number | null | undefined) {
    if (val == null) return <Badge variant="outline" className="text-muted-foreground">—</Badge>
    return <Badge variant="secondary" className="font-mono">{val.toFixed(1)}</Badge>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Interview Scores Panel</h1>
          <p className="text-muted-foreground mt-1">Review all submitted panel scores across applicants.</p>
        </div>
      </div>

      <div className="rounded-md border shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead>PIN</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Programme</TableHead>
              <TableHead className="text-center">Panel A</TableHead>
              <TableHead className="text-center">Panel B</TableHead>
              <TableHead className="text-center">Panel C</TableHead>
              <TableHead className="text-center">Avg Interview</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {applicants?.applicants?.map((a) => {
              const s = scoreMap.get(a.id)
              return (
                <TableRow key={a.id}>
                  <TableCell className="font-mono text-xs">{a.mohPin}</TableCell>
                  <TableCell className="font-medium">{a.surname}, {a.firstName}</TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">{a.programme}</TableCell>
                  <TableCell className="text-center">{scoreCell(s?.panelA)}</TableCell>
                  <TableCell className="text-center">{scoreCell(s?.panelB)}</TableCell>
                  <TableCell className="text-center">{scoreCell(s?.panelC)}</TableCell>
                  <TableCell className="text-center">{scoreCell(s?.avgInterview)}</TableCell>
                </TableRow>
              )
            })}
            {(!applicants?.applicants?.length) && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">No applicants found.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {applicants && (applicants.total ?? 0) > 10 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {Math.ceil((applicants.total ?? 0) / 10)}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= Math.ceil((applicants.total ?? 0) / 10)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
