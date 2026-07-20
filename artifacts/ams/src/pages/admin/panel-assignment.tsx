import * as React from "react"
import {
  useListApplicantsForPanelAssignment,
  useBulkAssignPanel,
  getListApplicantsForPanelAssignmentQueryKey,
} from "@workspace/api-client-react/api"
import type { PanelAssignmentApplicant } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Search, Loader2, Users, CheckSquare, Square, ChevronDown,
  UserCheck, UserX, Download, ChevronLeft, ChevronRight,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

const PANELS = ["Panel A", "Panel B"]
const PAGE_SIZE = 20

const PANEL_COLORS: Record<string, string> = {
  "Panel A": "bg-blue-100 text-blue-800 border-blue-200",
  "Panel B": "bg-purple-100 text-purple-800 border-purple-200",
}

function PanelBadge({ panel }: { panel?: string | null }) {
  if (!panel) {
    return (
      <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium border bg-gray-100 text-gray-500 border-gray-200 italic">
        Unassigned
      </span>
    )
  }
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold border ${PANEL_COLORS[panel] ?? "bg-gray-100 text-gray-700"}`}>
      {panel}
    </span>
  )
}

export default function PanelAssignmentPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const [search, setSearch]             = React.useState("")
  const [programme, setProgramme]       = React.useState("all")
  const [interviewDate, setInterviewDate] = React.useState("all")
  const [panelFilter, setPanelFilter]   = React.useState("all")
  const [selected, setSelected]         = React.useState<Set<number>>(new Set())
  const [page, setPage]                 = React.useState(1)

  // Reset to page 1 whenever filters change
  React.useEffect(() => { setPage(1) }, [search, programme, interviewDate, panelFilter])

  const { data: applicants = [], isLoading } = useListApplicantsForPanelAssignment({
    search:        search    || undefined,
    programme:     programme !== "all" ? programme    : undefined,
    interviewDate: interviewDate !== "all" ? interviewDate : undefined,
    assignedPanel: panelFilter !== "all" ? panelFilter : undefined,
  })

  const assign = useBulkAssignPanel({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListApplicantsForPanelAssignmentQueryKey() })
        setSelected(new Set())
        const label = data.panel ?? "None (unassigned)"
        toast({ title: `${data.updated} applicant(s) → ${label}` })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Assignment failed", description: e?.data?.error }),
    },
  })

  const programmes  = [...new Set(applicants.map(a => a.programme))].sort()
  const dates       = [...new Set(applicants.map(a => a.interviewDate).filter(Boolean) as string[])].sort()

  const totalPages  = Math.max(1, Math.ceil(applicants.length / PAGE_SIZE))
  const pageSlice   = applicants.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const allOnPage   = pageSlice.map(a => a.id)
  const allSelected = allOnPage.length > 0 && allOnPage.every(id => selected.has(id))
  const someSelected = allOnPage.some(id => selected.has(id))

  const toggleAll = () => {
    if (allSelected) {
      setSelected(prev => { const next = new Set(prev); allOnPage.forEach(id => next.delete(id)); return next })
    } else {
      setSelected(prev => new Set([...prev, ...allOnPage]))
    }
  }

  const toggleOne = (id: number) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const doAssign = (panel: string | null) => {
    const ids = [...selected]
    if (!ids.length) return
    assign.mutate({ data: { applicantIds: ids, panel } })
  }

  // Quick bulk — by programme or date applied to ALL matching (ignores page selection)
  const bulkByField = (field: "programme" | "interviewDate", value: string, panel: string | null) => {
    const ids = applicants
      .filter(a => a[field] === value)
      .map(a => a.id)
    if (!ids.length) {
      toast({ variant: "destructive", title: "No applicants match that filter" })
      return
    }
    assign.mutate({ data: { applicantIds: ids, panel } })
  }

  const exportCsv = () => {
    const headers = ["MOH PIN","Serial No","Name","Programme","Gender","Interview Date","Interview Group","Assigned Panel","Status"]
    const rows = applicants.map(a => [
      a.mohPin, a.serialNumber ?? "", `${a.surname}, ${a.firstName}`,
      a.programme, a.gender, a.interviewDate ?? "", a.interviewGroup ?? "",
      a.assignedPanel ?? "Unassigned", a.status,
    ])
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url  = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url; anchor.download = "panel-assignments.csv"; anchor.click()
    URL.revokeObjectURL(url)
  }

  const selectedCount = selected.size

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Panel Assignment</h1>
          <p className="text-muted-foreground mt-1">
            Assign applicants to interview panels. Only applicants assigned to a panel can be seen and scored by that panel's interviewers.
          </p>
        </div>
        <Button variant="outline" className="flex items-center gap-2 shrink-0" onClick={exportCsv}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total",      value: applicants.length,                                              cls: "text-foreground" },
          { label: "Unassigned", value: applicants.filter(a => !a.assignedPanel).length,               cls: "text-amber-600" },
          { label: "Panel A",    value: applicants.filter(a => a.assignedPanel === "Panel A").length,   cls: "text-blue-600" },
          { label: "Panel B",    value: applicants.filter(a => a.assignedPanel === "Panel B").length,   cls: "text-purple-600" },
        ].map(({ label, value, cls }) => (
          <div key={label} className="bg-card border rounded-lg p-4 shadow-sm text-center">
            <p className={`text-3xl font-black ${cls}`}>{value}</p>
            <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">{label}</p>
          </div>
        ))}
      </div>

      {/* Bulk Quick-Assign by Programme */}
      {programmes.length > 0 && (
        <div className="bg-card border rounded-lg p-4 shadow-sm">
          <p className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" /> Quick Bulk Assign by Programme
          </p>
          <div className="flex flex-wrap gap-2">
            {programmes.map(prog => (
              <DropdownMenu key={prog}>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="text-xs h-8 flex items-center gap-1">
                    {prog} <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {PANELS.map(p => (
                    <DropdownMenuItem key={p} onSelect={() => bulkByField("programme", prog, p)}>
                      Assign all to {p}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onSelect={() => bulkByField("programme", prog, null)}>
                    Unassign all
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ))}
          </div>
        </div>
      )}

      {/* Bulk Quick-Assign by Date */}
      {dates.length > 0 && (
        <div className="bg-card border rounded-lg p-4 shadow-sm">
          <p className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" /> Quick Bulk Assign by Interview Date
          </p>
          <div className="flex flex-wrap gap-2">
            {dates.map(date => (
              <DropdownMenu key={date}>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="text-xs h-8 flex items-center gap-1">
                    {date} <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {PANELS.map(p => (
                    <DropdownMenuItem key={p} onSelect={() => bulkByField("interviewDate", date, p)}>
                      Assign all to {p}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onSelect={() => bulkByField("interviewDate", date, null)}>
                    Unassign all
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ))}
          </div>
        </div>
      )}

      {/* Main Table */}
      <div className="bg-card border rounded-lg shadow-sm">
        {/* Filters */}
        <div className="p-4 border-b bg-muted/20 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or MOH PIN..."
              className="pl-9 bg-background"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <Select value={programme} onValueChange={setProgramme}>
            <SelectTrigger className="w-[180px] bg-background"><SelectValue placeholder="All Programmes" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Programmes</SelectItem>
              {programmes.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={interviewDate} onValueChange={setInterviewDate}>
            <SelectTrigger className="w-[160px] bg-background"><SelectValue placeholder="All Dates" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Dates</SelectItem>
              {dates.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={panelFilter} onValueChange={setPanelFilter}>
            <SelectTrigger className="w-[150px] bg-background"><SelectValue placeholder="All Panels" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Panels</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {PANELS.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Bulk action bar */}
        {selectedCount > 0 && (
          <div className="px-4 py-2.5 bg-primary/5 border-b flex items-center gap-3 flex-wrap">
            <span className="text-sm font-semibold text-primary">{selectedCount} selected</span>
            <div className="flex items-center gap-2 flex-wrap">
              {PANELS.map(p => (
                <Button
                  key={p}
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs flex items-center gap-1"
                  onClick={() => doAssign(p)}
                  disabled={assign.isPending}
                >
                  <UserCheck className="h-3.5 w-3.5" /> Assign to {p}
                </Button>
              ))}
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs flex items-center gap-1 text-destructive border-destructive/30 hover:bg-destructive/5"
                onClick={() => doAssign(null)}
                disabled={assign.isPending}
              >
                <UserX className="h-3.5 w-3.5" /> Unassign
              </Button>
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs ml-auto"
              onClick={() => setSelected(new Set())}
            >
              Clear selection
            </Button>
          </div>
        )}

        <div className="relative">
          {(isLoading || assign.isPending) && (
            <div className="absolute inset-0 z-10 bg-background/60 flex items-center justify-center min-h-[200px]">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          )}
          <div className="overflow-x-auto"><Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-10">
                  <button
                    onClick={toggleAll}
                    className="flex items-center justify-center h-4 w-4 text-muted-foreground hover:text-foreground transition-colors"
                    title={allSelected ? "Deselect all" : "Select all on page"}
                  >
                    {allSelected ? <CheckSquare className="h-4 w-4 text-primary" /> : someSelected ? <CheckSquare className="h-4 w-4 text-primary/50" /> : <Square className="h-4 w-4" />}
                  </button>
                </TableHead>
                <TableHead>MOH PIN</TableHead>
                <TableHead>Applicant</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead>Interview Date</TableHead>
                <TableHead>Group</TableHead>
                <TableHead>Assigned Panel</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Quick Assign</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!isLoading && applicants.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="h-32 text-center text-muted-foreground">
                    No applicants found matching the current filters.
                  </TableCell>
                </TableRow>
              )}
              {pageSlice.map((a: PanelAssignmentApplicant) => (
                <TableRow
                  key={a.id}
                  className={selected.has(a.id) ? "bg-primary/5" : "hover:bg-muted/30"}
                  onClick={() => toggleOne(a.id)}
                  style={{ cursor: "pointer" }}
                >
                  <TableCell onClick={e => e.stopPropagation()}>
                    <button
                      onClick={() => toggleOne(a.id)}
                      className="flex items-center justify-center h-4 w-4"
                    >
                      {selected.has(a.id)
                        ? <CheckSquare className="h-4 w-4 text-primary" />
                        : <Square className="h-4 w-4 text-muted-foreground" />
                      }
                    </button>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{a.mohPin}</TableCell>
                  <TableCell>
                    <div className="font-medium">{a.surname}, {a.firstName}</div>
                  </TableCell>
                  <TableCell className="text-sm">{a.programme}</TableCell>
                  <TableCell className="text-sm">{a.interviewDate ?? "—"}</TableCell>
                  <TableCell className="text-sm">{a.interviewGroup ?? "—"}</TableCell>
                  <TableCell>
                    <PanelBadge panel={a.assignedPanel} />
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-muted-foreground">{a.status}</span>
                  </TableCell>
                  <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="h-7 text-xs flex items-center gap-1">
                          Assign <ChevronDown className="h-3 w-3" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {PANELS.map(p => (
                          <DropdownMenuItem
                            key={p}
                            onSelect={() => assign.mutate({ data: { applicantIds: [a.id], panel: p } })}
                            disabled={a.assignedPanel === p}
                          >
                            <UserCheck className="h-4 w-4 mr-2" />
                            {a.assignedPanel === p ? `✓ ${p}` : `Assign to ${p}`}
                          </DropdownMenuItem>
                        ))}
                        {a.assignedPanel && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive"
                              onSelect={() => assign.mutate({ data: { applicantIds: [a.id], panel: null } })}
                            >
                              <UserX className="h-4 w-4 mr-2" /> Unassign
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table></div>
        </div>
        {applicants.length > 0 && (
          <div className="px-4 py-3 border-t flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, applicants.length)} of {applicants.length} applicant{applicants.length !== 1 ? "s" : ""} · {applicants.filter((a: PanelAssignmentApplicant) => !a.assignedPanel).length} unassigned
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
