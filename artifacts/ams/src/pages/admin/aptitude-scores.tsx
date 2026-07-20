import * as React from "react"
import { useListApplicants, useUpsertAptitudeScore, getListApplicantsQueryKey } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Save, FileSpreadsheet, Check, ChevronLeft, ChevronRight } from "lucide-react"

const PAGE_SIZE = 20

const PROGRAMMES = [
  "General Nursing",
  "Midwifery",
  "Community Health",
  "Mental Health",
]

function ScoreRow({ applicant, onSave }: { applicant: any, onSave: (id: number, score: number) => void }) {
  const [score, setScore] = React.useState(applicant.aptitudeScore?.toString() || "")
  const [isDirty, setIsDirty] = React.useState(false)

  // Keep local state in sync if parent refreshes data
  React.useEffect(() => {
    setScore(applicant.aptitudeScore?.toString() || "")
    setIsDirty(false)
  }, [applicant.aptitudeScore])

  const handleSave = () => {
    const num = parseInt(score)
    if (!isNaN(num) && num >= 0 && num <= 50) {
      onSave(applicant.id, num)
      setIsDirty(false)
    }
  }

  return (
    <TableRow>
      <TableCell className="font-mono text-sm">{applicant.mohPin}</TableCell>
      <TableCell className="font-medium">{applicant.surname}, {applicant.firstName}</TableCell>
      <TableCell>{applicant.programme}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2 max-w-[150px]">
          <Input
            type="number"
            min="0"
            max="50"
            value={score}
            onChange={(e) => { setScore(e.target.value); setIsDirty(true) }}
            onKeyDown={(e) => e.key === "Enter" && handleSave()}
            className="text-right font-mono"
            placeholder="0–50"
          />
          <Button
            size="icon"
            variant={isDirty ? "default" : "ghost"}
            disabled={!isDirty || score === ""}
            onClick={handleSave}
            className={!isDirty && score !== "" ? "text-green-500 bg-green-50 hover:bg-green-100 hover:text-green-600" : ""}
          >
            {isDirty ? <Save className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}

export default function AptitudeScoresPage() {
  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [programme, setProgramme] = React.useState("all")
  const [page, setPage] = React.useState(1)
  const queryClient = useQueryClient()
  const { toast } = useToast()

  // Reset to page 1 when filters change
  React.useEffect(() => { setPage(1) }, [debouncedSearch, programme])

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(timer)
  }, [search])

  const { data } = useListApplicants({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    programme: programme !== "all" ? programme : undefined,
  })

  const applicants = data?.data ?? []
  const total      = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const saveScore = useUpsertAptitudeScore({
    mutation: {
      onSuccess: () => {
        toast({ title: "Score saved", description: "Aptitude score updated successfully." })
        queryClient.invalidateQueries({ queryKey: getListApplicantsQueryKey() })
      },
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Aptitude Test Scores</h1>
          <p className="text-muted-foreground mt-1">Enter scores manually out of 50 or upload via Excel.</p>
        </div>
        <Button variant="outline" className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-green-600" />
          Bulk Excel Upload
        </Button>
      </div>

      <div className="bg-card border rounded-lg shadow-sm">
        {/* Filters */}
        <div className="p-4 border-b bg-muted/20 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by PIN or name..."
              className="pl-9 bg-background"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={programme} onValueChange={setProgramme}>
            <SelectTrigger className="w-[200px] bg-background">
              <SelectValue placeholder="All Programmes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Programmes</SelectItem>
              {PROGRAMMES.map(p => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-[150px]">MOH PIN</TableHead>
                <TableHead>Applicant Name</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead className="w-[200px]">Score (Max 50)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applicants.map((applicant) => (
                <ScoreRow
                  key={applicant.id}
                  applicant={applicant}
                  onSave={(id, score) => saveScore.mutate({ id, data: { score } })}
                />
              ))}
              {applicants.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                    No applicants found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {total > 0 && (
          <div className="px-4 py-3 border-t flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total} applicant{total !== 1 ? "s" : ""}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="h-4 w-4 mr-1" /> Previous
              </Button>
              <span className="text-muted-foreground px-1">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Next <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
