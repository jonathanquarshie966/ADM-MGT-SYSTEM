import * as React from "react"
import { Search, Download, Plus, FileSpreadsheet, Loader2, X } from "lucide-react"
import {
  useListApplicants, useCreateApplicant, useImportApplicants,
  getListApplicantsQueryKey,
} from "@workspace/api-client-react/api"
import { Link } from "wouter"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"

const PROGRAMMES = ["General Nursing", "Midwifery", "Community Health", "Mental Health"]
const STATUSES = ["Application Submitted","Under Review","Invited for Interview","Interview Completed","Shortlisted","Not Selected"]

const STATUS_COLORS: Record<string, string> = {
  "Application Submitted": "outline",
  "Under Review": "warning",
  "Invited for Interview": "success",
  "Interview Completed": "default",
  "Shortlisted": "secondary",
  "Not Selected": "destructive",
}

const emptyForm = {
  mohPin: "", serialNumber: "", surname: "", firstName: "", gender: "Female" as "Male"|"Female",
  dateOfBirth: "", programme: "", phoneNumber: "", region: "", homeDistrict: "",
}

export default function ApplicantsPage() {
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [status, setStatus] = React.useState("all")
  const [showNew, setShowNew] = React.useState(false)
  const [showImport, setShowImport] = React.useState(false)
  const [form, setForm] = React.useState(emptyForm)
  const [importRows, setImportRows] = React.useState<string>("")
  const fileRef = React.useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const { toast } = useToast()

  React.useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1) }, 500)
    return () => clearTimeout(t)
  }, [search])

  const { data, isLoading } = useListApplicants(
    { page, limit: 10, search: debouncedSearch || undefined, status: status !== "all" ? status : undefined },
    { query: { keepPreviousData: true } }
  )

  const createApplicant = useCreateApplicant({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListApplicantsQueryKey() })
        setShowNew(false); setForm(emptyForm)
        toast({ title: "Applicant added successfully" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error || "Failed to add applicant" }),
    },
  })

  const importApplicants = useImportApplicants({
    mutation: {
      onSuccess: (r) => {
        queryClient.invalidateQueries({ queryKey: getListApplicantsQueryKey() })
        setShowImport(false); setImportRows("")
        toast({ title: `Import complete`, description: `${r.imported} imported, ${r.skipped} skipped` })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Import failed", description: e?.data?.error }),
    },
  })

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.mohPin || !form.surname || !form.firstName || !form.programme) {
      toast({ variant: "destructive", title: "MOH PIN, name and programme are required" }); return
    }
    createApplicant.mutate({ data: { ...form, status: "Application Submitted" } })
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => setImportRows(ev.target?.result as string)
    reader.readAsText(file)
  }

  const handleImport = () => {
    if (!importRows.trim()) { toast({ variant: "destructive", title: "Please paste CSV data or upload a file" }); return }
    const lines = importRows.trim().split("\n").filter(Boolean)
    const hasHeader = lines[0]?.toLowerCase().includes("mohpin") || lines[0]?.toLowerCase().includes("moh_pin") || lines[0]?.toLowerCase().includes("pin")
    const dataLines = hasHeader ? lines.slice(1) : lines
    const rows = dataLines.map(line => {
      const [mohPin, serialNumber, surname, firstName, gender, dateOfBirth, programme, phoneNumber, region] = line.split(",").map(s => s.trim().replace(/^"|"$/g, ""))
      return { mohPin, serialNumber, surname, firstName, gender: (gender as "Male"|"Female") || "Female", dateOfBirth: dateOfBirth || "", programme: programme || "General Nursing", phoneNumber, region }
    }).filter(r => r.mohPin && r.surname)
    if (rows.length === 0) { toast({ variant: "destructive", title: "No valid rows found in the data" }); return }
    importApplicants.mutate({ data: { applicants: rows } })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Applicants</h1>
          <p className="text-muted-foreground mt-1">Manage and review all applicant records.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex items-center gap-2" onClick={() => setShowImport(true)}>
            <FileSpreadsheet className="h-4 w-4" /> Import Excel / CSV
          </Button>
          <Button className="flex items-center gap-2" onClick={() => setShowNew(true)}>
            <Plus className="h-4 w-4" /> New Applicant
          </Button>
        </div>
      </div>

      <div className="bg-card border rounded-lg shadow-sm">
        <div className="p-4 border-b flex flex-col sm:flex-row gap-4 items-center justify-between bg-muted/20">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search by name, PIN, or Serial..." className="pl-9 bg-background" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={status} onValueChange={v => { setStatus(v); setPage(1) }}>
            <SelectTrigger className="w-[200px] bg-background"><SelectValue placeholder="All Statuses" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="relative">
          {isLoading && (
            <div className="absolute inset-0 z-10 bg-background/50 flex items-center justify-center min-h-[200px]">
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
                <TableRow><TableCell colSpan={7} className="h-32 text-center text-muted-foreground">No applicants found.</TableCell></TableRow>
              ) : data?.data?.map((a) => (
                <TableRow key={a.id} className="group">
                  <TableCell>
                    <div className="font-medium">{a.surname}, {a.firstName}</div>
                    <div className="text-xs text-muted-foreground">{a.phoneNumber || "No phone"}</div>
                  </TableCell>
                  <TableCell className="font-mono text-sm">{a.mohPin}</TableCell>
                  <TableCell>{a.programme}</TableCell>
                  <TableCell>{a.gender}</TableCell>
                  <TableCell>
                    {a.interviewDate
                      ? <div><div>{a.interviewDate}</div><div className="text-xs text-muted-foreground">Grp: {a.interviewGroup || "-"}</div></div>
                      : <span className="text-muted-foreground italic">Unscheduled</span>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={(STATUS_COLORS[a.status] || "outline") as any} className="whitespace-nowrap font-medium">{a.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/admin/applicants/${a.id}`} className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium border border-input bg-background hover:bg-accent h-9 px-3 transition-colors">View</Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {data && data.total > 0 && (
          <div className="p-4 border-t flex items-center justify-between bg-muted/10">
            <div className="text-sm text-muted-foreground">
              Showing {(page - 1) * 10 + 1}–{Math.min(page * 10, data.total)} of {data.total}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
              <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page * 10 >= data.total}>Next</Button>
            </div>
          </div>
        )}
      </div>

      {/* ── New Applicant Dialog ── */}
      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add New Applicant</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>MOH PIN *</Label>
                <Input placeholder="e.g. MOH001006" value={form.mohPin} onChange={e => setForm(f => ({ ...f, mohPin: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Serial Number</Label>
                <Input placeholder="e.g. SN-123456" value={form.serialNumber} onChange={e => setForm(f => ({ ...f, serialNumber: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Surname *</Label>
                <Input placeholder="Last name" value={form.surname} onChange={e => setForm(f => ({ ...f, surname: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>First Name *</Label>
                <Input placeholder="First name" value={form.firstName} onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Gender</Label>
                <Select value={form.gender} onValueChange={v => setForm(f => ({ ...f, gender: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Male">Male</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Date of Birth</Label>
                <Input type="date" value={form.dateOfBirth} onChange={e => setForm(f => ({ ...f, dateOfBirth: e.target.value }))} />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Programme *</Label>
                <Select value={form.programme} onValueChange={v => setForm(f => ({ ...f, programme: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select programme" /></SelectTrigger>
                  <SelectContent>{PROGRAMMES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Phone Number</Label>
                <Input placeholder="e.g. 0244000000" value={form.phoneNumber} onChange={e => setForm(f => ({ ...f, phoneNumber: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Region</Label>
                <Input placeholder="e.g. Ashanti" value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
              <Button type="submit" disabled={createApplicant.isPending}>
                {createApplicant.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add Applicant"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Import Dialog ── */}
      <Dialog open={showImport} onOpenChange={setShowImport}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Import Applicants</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="bg-muted/30 rounded-lg p-3 text-sm space-y-1">
              <p className="font-semibold">CSV Column Order:</p>
              <p className="font-mono text-xs text-muted-foreground">mohPin, serialNumber, surname, firstName, gender, dateOfBirth, programme, phoneNumber, region</p>
            </div>
            <div className="space-y-1.5">
              <Label>Upload CSV File</Label>
              <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleFileChange} />
              <Button variant="outline" className="w-full" type="button" onClick={() => fileRef.current?.click()}>
                <FileSpreadsheet className="h-4 w-4 mr-2" /> Choose File
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label>Or paste CSV data directly</Label>
              <textarea
                className="w-full h-40 rounded-md border border-input bg-background px-3 py-2 text-sm font-mono resize-y placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder={"MOH001010,SN-100010,Boateng,Akua,Female,1998-05-12,General Nursing,0244123456,Ashanti\nMOH001011,SN-100011,Mensah,Kofi,Male,1999-03-08,Midwifery,0201234567,Western"}
                value={importRows}
                onChange={e => setImportRows(e.target.value)}
              />
            </div>
            {importRows && (
              <div className="text-sm text-muted-foreground">{importRows.trim().split("\n").filter(Boolean).length} rows ready to import</div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowImport(false); setImportRows("") }}>Cancel</Button>
            <Button onClick={handleImport} disabled={importApplicants.isPending || !importRows.trim()}>
              {importApplicants.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
