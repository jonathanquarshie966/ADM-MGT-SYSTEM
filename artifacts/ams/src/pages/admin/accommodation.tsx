import * as React from "react"
import {
  useListAccommodationRequests,
  useGetAccommodationSummary,
  useUpdateAccommodationRequest,
  useDeleteAccommodationRequest,
  getListAccommodationRequestsQueryKey,
  getGetAccommodationSummaryQueryKey,
} from "@workspace/api-client-react/api"
import type { AccommodationRequest } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, BedDouble, Loader2, Pencil, Download, Trash2, CheckSquare, Square } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

const STATUS_BADGE: Record<string, string> = {
  pending:   "bg-amber-100 text-amber-800 border-amber-200",
  approved:  "bg-emerald-100 text-emerald-800 border-emerald-200",
  allocated: "bg-indigo-100 text-indigo-800 border-indigo-200",
  declined:  "bg-red-100 text-red-800 border-red-200",
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending", approved: "Approved", allocated: "Allocated", declined: "Declined",
}

export default function AccommodationPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const [search, setSearch]       = React.useState("")
  const [programme, setProgramme] = React.useState("all")
  const [gender, setGender]       = React.useState("all")
  const [selected, setSelected]   = React.useState<Set<number>>(new Set())
  const [showBulkConfirm, setShowBulkConfirm] = React.useState(false)

  const { data: summary } = useGetAccommodationSummary()
  const { data: requests, isLoading } = useListAccommodationRequests({
    search:     search || undefined,
    programme:  programme !== "all" ? programme : undefined,
    gender:     gender    !== "all" ? gender    : undefined,
  })

  const [editReq, setEditReq]     = React.useState<AccommodationRequest | null>(null)
  const [allotForm, setAllotForm] = React.useState({
    hostelName: "", block: "", roomNumber: "", bedNumber: "",
    allocationStatus: "pending" as "pending" | "approved" | "allocated" | "declined",
  })

  const updateReq = useUpdateAccommodationRequest({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAccommodationRequestsQueryKey() })
        queryClient.invalidateQueries({ queryKey: getGetAccommodationSummaryQueryKey() })
        setEditReq(null)
        toast({ title: "Accommodation record updated" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error }),
    },
  })

  const deleteReq = useDeleteAccommodationRequest({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAccommodationRequestsQueryKey() })
        queryClient.invalidateQueries({ queryKey: getGetAccommodationSummaryQueryKey() })
        toast({ title: "Request deleted" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error }),
    },
  })

  // Selection helpers
  const allIds = requests?.map(r => r.id) ?? []
  const allSelected = allIds.length > 0 && allIds.every(id => selected.has(id))
  const someSelected = allIds.some(id => selected.has(id))

  const toggleAll = () => {
    setSelected(prev => {
      const next = new Set(prev)
      if (allSelected) { allIds.forEach(id => next.delete(id)) }
      else { allIds.forEach(id => next.add(id)) }
      return next
    })
  }

  const toggleOne = (id: number) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const handleBulkDelete = async () => {
    const ids = [...selected]
    setShowBulkConfirm(false)
    let deleted = 0
    for (const id of ids) {
      try { await deleteReq.mutateAsync({ id }); deleted++ } catch {}
    }
    setSelected(new Set())
    toast({ title: `${deleted} request${deleted !== 1 ? "s" : ""} deleted` })
  }

  const handleSingleDelete = (r: AccommodationRequest) => {
    if (confirm(`Delete accommodation request for "${r.name}"? This cannot be undone.`)) {
      deleteReq.mutate({ id: r.id })
      setSelected(prev => { const next = new Set(prev); next.delete(r.id); return next })
    }
  }

  const openEdit = (r: AccommodationRequest) => {
    setEditReq(r)
    setAllotForm({
      hostelName:       r.hostelName       ?? "",
      block:            r.block            ?? "",
      roomNumber:       r.roomNumber       ?? "",
      bedNumber:        r.bedNumber        ?? "",
      allocationStatus: r.allocationStatus as any,
    })
  }

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editReq) return
    updateReq.mutate({ id: editReq.id, data: allotForm })
  }

  const handleExport = () => {
    if (!requests?.length) return
    const headers = ["Name","MOH PIN","Programme","Gender","Phone","Region","District","Interview Date","Arrival Date","Status","Hostel","Block","Room","Bed","Special Requirements"]
    const rows = requests.map(r => [
      r.name, r.mohPin, r.programme, r.gender,
      r.phoneNumber ?? "", r.region ?? "", r.district ?? "",
      r.interviewDate ?? "", r.arrivalDate ?? "",
      STATUS_LABELS[r.allocationStatus] ?? r.allocationStatus,
      r.hostelName ?? "", r.block ?? "", r.roomNumber ?? "", r.bedNumber ?? "",
      r.specialRequirements ?? "",
    ])
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a"); a.href = url; a.download = "accommodation-requests.csv"; a.click()
    URL.revokeObjectURL(url)
  }

  const programmes = [...new Set(requests?.map(r => r.programme) ?? [])].sort()

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Accommodation Requests</h1>
          <p className="text-muted-foreground mt-1">Manage overnight accommodation for applicants.</p>
        </div>
        <Button variant="outline" className="flex items-center gap-2" onClick={handleExport} disabled={!requests?.length}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-card border rounded-lg p-4 shadow-sm text-center">
          <p className="text-3xl font-black text-primary">{summary?.total ?? 0}</p>
          <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">Total Requests</p>
        </div>
        <div className="bg-card border rounded-lg p-4 shadow-sm text-center">
          <p className="text-3xl font-black text-blue-600">{summary?.male ?? 0}</p>
          <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">Male</p>
        </div>
        <div className="bg-card border rounded-lg p-4 shadow-sm text-center">
          <p className="text-3xl font-black text-pink-600">{summary?.female ?? 0}</p>
          <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">Female</p>
        </div>
        <div className="bg-card border rounded-lg p-4 shadow-sm text-center">
          <p className="text-3xl font-black text-indigo-600">
            {requests?.filter(r => r.allocationStatus === "allocated").length ?? 0}
          </p>
          <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">Allocated</p>
        </div>
      </div>

      {/* Programme Distribution */}
      {summary && Object.keys(summary.byProgramme).length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(summary.byProgramme).map(([prog, cnt]) => (
            <div key={prog} className="bg-muted/30 border rounded-lg p-3 flex justify-between items-center">
              <p className="text-xs text-muted-foreground truncate pr-2">{prog}</p>
              <p className="font-bold text-lg text-foreground shrink-0">{cnt}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="bg-card border rounded-lg shadow-sm">
        <div className="p-4 border-b flex flex-col sm:flex-row gap-3 bg-muted/20">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or PIN..."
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
          <Select value={gender} onValueChange={setGender}>
            <SelectTrigger className="w-[130px] bg-background"><SelectValue placeholder="All Genders" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Genders</SelectItem>
              <SelectItem value="Female">Female</SelectItem>
              <SelectItem value="Male">Male</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Bulk action bar */}
        {selected.size > 0 && (
          <div className="px-4 py-2.5 bg-destructive/5 border-b border-destructive/20 flex items-center gap-3">
            <span className="text-sm font-semibold text-destructive">{selected.size} selected</span>
            <Button
              size="sm" variant="destructive"
              className="h-7 text-xs flex items-center gap-1.5"
              onClick={() => setShowBulkConfirm(true)}
              disabled={deleteReq.isPending}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Selected
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs ml-auto" onClick={() => setSelected(new Set())}>
              Clear selection
            </Button>
          </div>
        )}

        <div className="relative">
          {isLoading && (
            <div className="absolute inset-0 z-10 bg-background/50 flex items-center justify-center min-h-[200px]">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          )}
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-10">
                  <button onClick={toggleAll} className="flex items-center justify-center h-4 w-4 text-muted-foreground hover:text-foreground transition-colors">
                    {allSelected
                      ? <CheckSquare className="h-4 w-4 text-primary" />
                      : someSelected
                        ? <CheckSquare className="h-4 w-4 text-primary/50" />
                        : <Square className="h-4 w-4" />}
                  </button>
                </TableHead>
                <TableHead>Applicant</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead>Gender</TableHead>
                <TableHead>Region / District</TableHead>
                <TableHead>Interview Date</TableHead>
                <TableHead>Arrival Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!isLoading && requests?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="h-32 text-center text-muted-foreground">
                    No accommodation requests yet.
                  </TableCell>
                </TableRow>
              )}
              {requests?.map(r => (
                <TableRow key={r.id} className={`group ${selected.has(r.id) ? "bg-primary/5" : ""}`}>
                  <TableCell onClick={() => toggleOne(r.id)} className="cursor-pointer">
                    {selected.has(r.id)
                      ? <CheckSquare className="h-4 w-4 text-primary" />
                      : <Square className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{r.name}</div>
                    <div className="text-xs font-mono text-muted-foreground">{r.mohPin}</div>
                    {r.phoneNumber && <div className="text-xs text-muted-foreground">{r.phoneNumber}</div>}
                  </TableCell>
                  <TableCell className="text-sm">{r.programme}</TableCell>
                  <TableCell className="text-sm">{r.gender}</TableCell>
                  <TableCell className="text-sm">
                    <div>{r.region ?? "—"}</div>
                    {r.district && <div className="text-xs text-muted-foreground">{r.district}</div>}
                  </TableCell>
                  <TableCell className="text-sm">{r.interviewDate ?? "—"}</TableCell>
                  <TableCell className="text-sm">{r.arrivalDate ?? "—"}</TableCell>
                  <TableCell>
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold border ${STATUS_BADGE[r.allocationStatus] ?? ""}`}>
                      {STATUS_LABELS[r.allocationStatus] ?? r.allocationStatus}
                    </span>
                    {r.allocationStatus === "allocated" && r.hostelName && (
                      <div className="text-xs text-muted-foreground mt-0.5">{r.hostelName} · Rm {r.roomNumber}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="sm" className="flex items-center gap-1" onClick={() => openEdit(r)}>
                        <Pencil className="h-3.5 w-3.5" /> Allocate
                      </Button>
                      <Button
                        variant="ghost" size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleSingleDelete(r)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* ── Bulk Delete Confirm ── */}
      <Dialog open={showBulkConfirm} onOpenChange={setShowBulkConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle className="text-destructive flex items-center gap-2"><Trash2 className="h-5 w-5" /> Delete {selected.size} Requests?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This will permanently delete {selected.size} accommodation request{selected.size !== 1 ? "s" : ""}. This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleBulkDelete} disabled={deleteReq.isPending}>
              {deleteReq.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : `Delete ${selected.size} Requests`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Allocate Dialog ── */}
      <Dialog open={editReq !== null} onOpenChange={() => setEditReq(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BedDouble className="h-5 w-5" /> Hostel Allocation — {editReq?.name}
            </DialogTitle>
          </DialogHeader>
          {editReq && (
            <div className="text-sm text-muted-foreground space-y-0.5 mb-2 border rounded-lg p-3 bg-muted/20">
              <p><strong>PIN:</strong> {editReq.mohPin}</p>
              <p><strong>Gender:</strong> {editReq.gender}</p>
              <p><strong>Programme:</strong> {editReq.programme}</p>
              {editReq.specialRequirements && <p><strong>Special Needs:</strong> {editReq.specialRequirements}</p>}
            </div>
          )}
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label>Status</Label>
                <Select value={allotForm.allocationStatus} onValueChange={v => setAllotForm(f => ({ ...f, allocationStatus: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="allocated">Allocated (assign room)</SelectItem>
                    <SelectItem value="declined">Declined</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {allotForm.allocationStatus === "allocated" && (
                <>
                  <div className="col-span-2 space-y-1.5">
                    <Label>Hostel Name</Label>
                    <Input placeholder="e.g. Female Hostel A" value={allotForm.hostelName} onChange={e => setAllotForm(f => ({ ...f, hostelName: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Block</Label>
                    <Input placeholder="e.g. Block B" value={allotForm.block} onChange={e => setAllotForm(f => ({ ...f, block: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Room Number</Label>
                    <Input placeholder="e.g. 12" value={allotForm.roomNumber} onChange={e => setAllotForm(f => ({ ...f, roomNumber: e.target.value }))} />
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <Label>Bed Number</Label>
                    <Input placeholder="e.g. Bed 3" value={allotForm.bedNumber} onChange={e => setAllotForm(f => ({ ...f, bedNumber: e.target.value }))} />
                  </div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditReq(null)}>Cancel</Button>
              <Button type="submit" disabled={updateReq.isPending}>
                {updateReq.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Allocation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
