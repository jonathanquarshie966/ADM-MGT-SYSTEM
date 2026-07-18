import * as React from "react"
import {
  useListApplicants,
  useGetAllScoresSummary,
  useGetScoreLockStatus,
  useLockScores,
  getGetScoreLockStatusQueryKey,
  getListApplicantsQueryKey,
  getGetAllScoresSummaryQueryKey,
} from "@workspace/api-client-react/api"
import type { ApplicantPanelScore } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Lock, Unlock, AlertCircle } from "lucide-react"

export default function InterviewScoresPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = React.useState(1)

  const { data: applicants } = useListApplicants({ page, limit: 10 })
  const { data: allScores } = useGetAllScoresSummary()
  const { data: lockStatus } = useGetScoreLockStatus()

  // Build a quick lookup map by applicantId
  const scoreMap = React.useMemo(() => {
    const m = new Map<number, ApplicantPanelScore>()
    allScores?.forEach((s) => m.set(s.applicantId, s))
    return m
  }, [allScores])

  const toggleLock = useLockScores({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetScoreLockStatusQueryKey() })
        queryClient.invalidateQueries({ queryKey: getListApplicantsQueryKey() })
        queryClient.invalidateQueries({ queryKey: getGetAllScoresSummaryQueryKey() })
      },
    },
  })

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
        <div className="flex items-center gap-3">
          {lockStatus?.locked ? (
            <Badge variant="destructive" className="flex items-center gap-1 py-1.5 px-3">
              <Lock className="h-3.5 w-3.5" /> Locked
            </Badge>
          ) : (
            <Badge variant="outline" className="flex items-center gap-1 py-1.5 px-3 border-green-500 text-green-600 bg-green-50">
              <Unlock className="h-3.5 w-3.5" /> Unlocked
            </Badge>
          )}

          <Button
            variant={lockStatus?.locked ? "outline" : "destructive"}
            className="flex items-center gap-2"
            onClick={() => {
              if (confirm(`Are you sure you want to ${lockStatus?.locked ? "unlock" : "lock"} all scores?`)) {
                toggleLock.mutate({ data: { locked: !lockStatus?.locked } })
              }
            }}
          >
            {lockStatus?.locked ? (
              <><Unlock className="h-4 w-4" /> Unlock Scores</>
            ) : (
              <><Lock className="h-4 w-4" /> Lock All Scores</>
            )}
          </Button>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-lg flex gap-3 shadow-sm">
        <AlertCircle className="h-5 w-5 shrink-0" />
        <div className="text-sm">
          <p className="font-semibold">Score Locking Policy</p>
          <p>When scores are locked, interviewers can no longer submit or edit their assessments. Ensure all interview panels have finished grading before locking.</p>
        </div>
      </div>

      <div className="bg-card border rounded-lg shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Applicant Name</TableHead>
              <TableHead>MOH PIN</TableHead>
              <TableHead>Programme</TableHead>
              <TableHead className="text-center">Panel A</TableHead>
              <TableHead className="text-center">Panel B</TableHead>
              <TableHead className="text-center">Panel C</TableHead>
              <TableHead className="text-center font-bold text-primary">Avg Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {applicants?.data?.map((applicant) => {
              const sc = scoreMap.get(applicant.id)
              return (
                <TableRow key={applicant.id}>
                  <TableCell className="font-medium">{applicant.surname}, {applicant.firstName}</TableCell>
                  <TableCell className="font-mono text-sm">{applicant.mohPin}</TableCell>
                  <TableCell>{applicant.programme}</TableCell>
                  <TableCell className="text-center">{scoreCell(sc?.panelA)}</TableCell>
                  <TableCell className="text-center">{scoreCell(sc?.panelB)}</TableCell>
                  <TableCell className="text-center">{scoreCell(sc?.panelC)}</TableCell>
                  <TableCell className="text-center font-bold text-primary">
                    {sc?.avgInterview != null ? sc.avgInterview.toFixed(1) : "—"}
                  </TableCell>
                </TableRow>
              )
            })}
            {applicants?.data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                  No applicants found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        {applicants && applicants.total > 0 && (
          <div className="p-4 border-t flex items-center justify-between bg-muted/10">
            <div className="text-sm text-muted-foreground">
              Showing <span className="font-medium text-foreground">{(page - 1) * 10 + 1}</span> to{" "}
              <span className="font-medium text-foreground">{Math.min(page * 10, applicants.total)}</span> of{" "}
              <span className="font-medium text-foreground">{applicants.total}</span> applicants
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                Previous
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page * 10 >= applicants.total}>
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
