import * as React from "react"
import { useListApplicants, useUpsertAptitudeScore, getListApplicantsQueryKey } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Save, FileSpreadsheet, Check } from "lucide-react"

// A custom row component to handle local state for inputs
function ScoreRow({ applicant, onSave }: { applicant: any, onSave: (id: number, score: number) => void }) {
  const [score, setScore] = React.useState(applicant.aptitudeScore?.toString() || "")
  const [isDirty, setIsDirty] = React.useState(false)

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
            onChange={(e) => {
              setScore(e.target.value)
              setIsDirty(true)
            }}
            className="text-right font-mono"
            placeholder="0-50"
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
  const queryClient = useQueryClient()
  const { toast } = useToast()

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 500)
    return () => clearTimeout(timer)
  }, [search])

  const { data } = useListApplicants({ limit: 50, search: debouncedSearch || undefined })
  const saveScore = useUpsertAptitudeScore({
    mutation: {
      onSuccess: () => {
        toast({ title: "Score saved", description: "Aptitude score updated successfully." })
        queryClient.invalidateQueries({ queryKey: getListApplicantsQueryKey() })
      }
    }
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
        <div className="p-4 border-b bg-muted/20">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search by PIN or Name..." 
              className="pl-9 bg-background"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto"><Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[150px]">MOH PIN</TableHead>
              <TableHead>Applicant Name</TableHead>
              <TableHead>Programme</TableHead>
              <TableHead className="w-[200px]">Score (Max 50)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.data?.map((applicant) => (
              <ScoreRow 
                key={applicant.id} 
                applicant={applicant} 
                onSave={(id, score) => saveScore.mutate({ id, data: { score } })} 
              />
            ))}
            {data?.data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                  No applicants found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table></div>
      </div>
    </div>
  )
}
