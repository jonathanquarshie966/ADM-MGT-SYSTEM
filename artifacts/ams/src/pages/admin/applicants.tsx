import * as React from "react"
import { Search, Filter, Download, Plus, FileSpreadsheet, Loader2 } from "lucide-react"
import { useListApplicants, getListApplicantsQueryKey } from "@workspace/api-client-react/api"
import { Link } from "wouter"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useQueryClient } from "@tanstack/react-query"

export default function ApplicantsPage() {
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [status, setStatus] = React.useState<string>("all")
  
  const queryClient = useQueryClient()

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1) // Reset page on new search
    }, 500)
    return () => clearTimeout(timer)
  }, [search])

  const { data, isLoading } = useListApplicants(
    { 
      page, 
      limit: 10, 
      search: debouncedSearch || undefined,
      status: status !== "all" ? status : undefined 
    },
    { 
      query: { 
        queryKey: getListApplicantsQueryKey({ 
          page, 
          limit: 10, 
          search: debouncedSearch || undefined,
          status: status !== "all" ? status : undefined 
        }),
        keepPreviousData: true
      } 
    }
  )

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
    "Application Submitted": "outline",
    "Under Review": "warning",
    "Invited for Interview": "success",
    "Interview Completed": "default",
    "Shortlisted": "primary" as any,
    "Verified": "success",
    "Temporary Admission": "success",
    "Not Selected": "destructive",
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Applicants</h1>
          <p className="text-muted-foreground mt-1">Manage and review all applicant records.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4" />
            Import Excel
          </Button>
          <Button variant="outline" className="flex items-center gap-2">
            <Download className="h-4 w-4" />
            Export
          </Button>
          <Button className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            New Applicant
          </Button>
        </div>
      </div>

      <div className="bg-card border rounded-lg shadow-sm">
        <div className="p-4 border-b flex flex-col sm:flex-row gap-4 items-center justify-between bg-muted/20">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search by name, PIN, or Serial..." 
              className="pl-9 bg-background"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Select value={status} onValueChange={(val) => { setStatus(val); setPage(1); }}>
              <SelectTrigger className="w-[180px] bg-background">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="Application Submitted">Application Submitted</SelectItem>
                <SelectItem value="Under Review">Under Review</SelectItem>
                <SelectItem value="Invited for Interview">Invited for Interview</SelectItem>
                <SelectItem value="Interview Completed">Interview Completed</SelectItem>
                <SelectItem value="Shortlisted">Shortlisted</SelectItem>
                <SelectItem value="Not Selected">Not Selected</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" className="shrink-0 bg-background">
              <Filter className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        </div>

        <div className="relative">
          {isLoading && (
            <div className="absolute inset-0 z-10 bg-background/50 backdrop-blur-[1px] flex items-center justify-center min-h-[200px]">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          )}
          
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead>Applicant</TableHead>
                <TableHead>MOH PIN</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead>Gender</TableHead>
                <TableHead>Interview Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.data?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    No applicants found matching your criteria.
                  </TableCell>
                </TableRow>
              ) : (
                data?.data?.map((applicant) => (
                  <TableRow key={applicant.id} className="group">
                    <TableCell>
                      <div className="font-medium text-foreground">{applicant.surname}, {applicant.firstName}</div>
                      <div className="text-xs text-muted-foreground">{applicant.phoneNumber || "No phone"}</div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{applicant.mohPin}</TableCell>
                    <TableCell>{applicant.programme}</TableCell>
                    <TableCell>{applicant.gender}</TableCell>
                    <TableCell>
                      {applicant.interviewDate ? (
                        <div>
                          <div>{applicant.interviewDate}</div>
                          <div className="text-xs text-muted-foreground">Grp: {applicant.interviewGroup || '-'}</div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground italic">Unscheduled</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusColors[applicant.status] || "outline"} className="whitespace-nowrap font-medium">
                        {applicant.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/admin/applicants/${applicant.id}`} className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-3">
                        View
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        
        {data && data.total > 0 && (
          <div className="p-4 border-t flex items-center justify-between bg-muted/10">
            <div className="text-sm text-muted-foreground">
              Showing <span className="font-medium text-foreground">{(page - 1) * 10 + 1}</span> to <span className="font-medium text-foreground">{Math.min(page * 10, data.total)}</span> of <span className="font-medium text-foreground">{data.total}</span> applicants
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Previous
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setPage(p => p + 1)}
                disabled={page * 10 >= data.total}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
