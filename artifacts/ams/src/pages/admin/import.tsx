import * as React from "react"
import { useImportApplicants } from "@workspace/api-client-react/api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  ClipboardPaste, Upload, Trash2, CheckCircle2, AlertCircle, Loader2,
} from "lucide-react"

// ── Types ────────────────────────────────────────────────────────────────────

type WaecRow = { course: string; subject: string; grade: string; indexNumber: string; examDate: string }

type ParsedApplicant = {
  mohPin: string
  serialNumber: string
  surname: string
  firstName: string
  otherNames?: string
  gender: "Male" | "Female"
  programme: string
  phoneNumber?: string
  email?: string
  region?: string
  district?: string
  // Academic
  applicationType?: string
  aggregateGrade?: number
  waecResults?: string        // JSON string
  // Personal
  ghanaCard?: string
  dateOfBirth?: string
  birthPlace?: string
  nationality?: string
  languages?: string
  medicalCondition?: string
  // Contact
  residentialAddress?: string
  city?: string
  digitalAddress?: string
  // Guardian
  guardianName?: string
  guardianPhone?: string
  // parse meta
  _raw: string
  _error?: string
}

// ── Programme mapping ─────────────────────────────────────────────────────────

const mapProgramme = (raw: string): string => {
  const up = raw.toUpperCase()
  if (up.includes("COMMUNITY HEALTH")) return "Community Health"
  if (up.includes("MENTAL HEALTH"))    return "Mental Health"
  if (up.includes("MIDWIFERY"))        return "Midwifery"
  if (up.includes("GENERAL NURSING") || up.includes("NURSING")) return "General Nursing"
  return raw
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Return the value that immediately follows a label line. */
const after = (lines: string[], label: string): string => {
  const idx = lines.findIndex(l => l.trim() === label)
  if (idx === -1) return ""
  for (let i = idx + 1; i < lines.length; i++) {
    const v = lines[i].trim()
    if (v) return v
  }
  return ""
}

/** Return all non-empty lines between a start label and any stop label. */
const between = (lines: string[], startLabel: string, stopLabels: string[]): string => {
  const idx = lines.findIndex(l => l.trim() === startLabel)
  if (idx === -1) return ""
  const chunks: string[] = []
  for (let i = idx + 1; i < lines.length; i++) {
    if (stopLabels.some(s => lines[i].trim() === s)) break
    const v = lines[i].trim()
    if (v) chunks.push(v)
  }
  return chunks.join(" ")
}

/** Parse the WAEC results table from the copied text. */
const parseWaec = (lines: string[]): WaecRow[] => {
  const headerIdx = lines.findIndex(l =>
    l.includes("WAEC Course") || l.includes("Course / Type")
  )
  if (headerIdx === -1) return []

  const rows: WaecRow[] = []
  const stopKeywords = ["Personal Details", "Given Names", "Surname", "Ghana Card"]

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    if (stopKeywords.some(k => line === k)) break

    // Tab-separated (most browsers) or multiple-space separated
    const parts = line.split(/\t+/).map(s => s.trim())
    if (parts.length >= 4) {
      rows.push({
        course:      parts[0] || "",
        subject:     parts[1] || "",
        grade:       parts[2] || "",
        indexNumber: parts[3] || "",
        examDate:    parts[4] || "",
      })
    }
  }
  return rows
}

// ── Parser ───────────────────────────────────────────────────────────────────

const parsePortalText = (raw: string): ParsedApplicant => {
  const lines = raw.split(/\r?\n/)

  const mohPin    = after(lines, "Application PIN")
  const progRaw   = between(lines, "Program Name", ["Academic Details", "Application Type", "Aggregate Grade"])
  const programme = progRaw ? mapProgramme(progRaw) : ""
  const firstName = after(lines, "Given Names")
  const surname   = after(lines, "Surname")
  const genderRaw = after(lines, "Gender")
  const gender: "Male" | "Female" = genderRaw.toUpperCase().startsWith("F") ? "Female" : "Male"

  // Academic
  const applicationType = after(lines, "Application Type")
  const aggregateRaw    = after(lines, "Aggregate Grade")
  const aggregateGrade  = aggregateRaw ? parseInt(aggregateRaw, 10) : undefined
  const waecRows        = parseWaec(lines)
  const waecResults     = waecRows.length ? JSON.stringify(waecRows) : undefined

  // Personal
  const ghanaCard       = after(lines, "Ghana Card")
  const dateOfBirth     = after(lines, "Date of Birth")
  const birthPlace      = after(lines, "Birth Place (Town/City)")
  const nationality     = after(lines, "Nationality")
  const languages       = after(lines, "Languages Spoken")
  const medicalCondition = after(lines, "Medical Condition/Disability")

  // Contact
  const residentialAddress = between(lines, "Residential Address", ["City / Town", "City/Town", "Region"])
  const city           = after(lines, "City / Town") || after(lines, "City/Town")
  const region         = after(lines, "Region")
  const district       = between(lines, "District", ["Digital Address"])
  const digitalAddress = after(lines, "Digital Address")
  const phoneNumber    = after(lines, "Primary Phone")
  const email          = after(lines, "Email Address")

  // Guardian
  const guardianSection = lines.findIndex(l => l.trim() === "Parent/Guardian/Next of Kin")
  const guardianName  = guardianSection !== -1 ? after(lines.slice(guardianSection), "Full Name") : ""
  const guardianPhone = guardianSection !== -1 ? after(lines.slice(guardianSection), "Contact Number") : ""

  const missing: string[] = []
  if (!mohPin)    missing.push("Application PIN")
  if (!surname)   missing.push("Surname")
  if (!firstName) missing.push("Given Names")
  if (!programme) missing.push("Program Name")

  return {
    mohPin,
    serialNumber: mohPin,
    surname,
    firstName,
    gender,
    programme,
    phoneNumber:       phoneNumber       || undefined,
    email:             email             || undefined,
    region:            region            || undefined,
    district:          district          || undefined,
    applicationType:   applicationType   || undefined,
    aggregateGrade:    isNaN(aggregateGrade as number) ? undefined : aggregateGrade,
    waecResults,
    ghanaCard:         ghanaCard         || undefined,
    dateOfBirth:       dateOfBirth       || undefined,
    birthPlace:        birthPlace        || undefined,
    nationality:       nationality       || undefined,
    languages:         languages         || undefined,
    medicalCondition:  medicalCondition  || undefined,
    residentialAddress: residentialAddress || undefined,
    city:              city              || undefined,
    digitalAddress:    digitalAddress    || undefined,
    guardianName:      guardianName      || undefined,
    guardianPhone:     guardianPhone     || undefined,
    _raw: raw,
    _error: missing.length ? `Missing: ${missing.join(", ")}` : undefined,
  }
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function ImportApplicantsPage() {
  const { toast } = useToast()
  const importMutation = useImportApplicants()

  const [pasteText, setPasteText] = React.useState("")
  const [queue, setQueue]         = React.useState<ParsedApplicant[]>([])
  const [upsert, setUpsert]       = React.useState(false)
  const [result, setResult]       = React.useState<{ imported: number; updated?: number; skipped: number; errors: string[] } | null>(null)

  const preview = React.useMemo(() => {
    if (!pasteText.trim()) return null
    return parsePortalText(pasteText)
  }, [pasteText])

  const addToQueue = () => {
    if (!preview) return
    if (queue.some(q => q.mohPin === preview.mohPin)) {
      toast({ variant: "destructive", title: "Already queued", description: `${preview.mohPin} is already in the list.` })
      return
    }
    setQueue(prev => [...prev, preview])
    setPasteText("")
    toast({ title: "Added to queue", description: `${preview.surname}, ${preview.firstName} (${preview.mohPin})` })
  }

  const removeFromQueue = (mohPin: string) =>
    setQueue(prev => prev.filter(a => a.mohPin !== mohPin))

  const handleImport = () => {
    const valid = queue.filter(a => !a._error)
    if (valid.length === 0) {
      toast({ variant: "destructive", title: "No valid applicants", description: "Fix or remove errored entries first." })
      return
    }
    importMutation.mutate(
      { data: { applicants: valid.map(({ _raw, _error, ...rest }) => rest as any), upsert } },
      {
        onSuccess: (data) => {
          setResult(data)
          setQueue(prev => prev.filter(a =>
            (data.errors ?? []).some((e: string) => e.includes(a.mohPin))
          ))
          const parts = [`${data.imported} imported`]
          if (data.updated) parts.push(`${data.updated} updated`)
          if (data.skipped)  parts.push(`${data.skipped} skipped`)
          toast({ title: "Import complete", description: parts.join(", ") + "." })
        },
        onError: () => {
          toast({ variant: "destructive", title: "Import failed", description: "Server error. Please try again." })
        },
      }
    )
  }

  const validCount   = queue.filter(a => !a._error).length
  const invalidCount = queue.filter(a =>  a._error).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Import Applicants</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Open each applicant's page on the MOH portal, press{" "}
          <kbd className="px-1 py-0.5 rounded border bg-muted text-xs font-mono">Ctrl+A</kbd>{" "}
          then{" "}
          <kbd className="px-1 py-0.5 rounded border bg-muted text-xs font-mono">Ctrl+C</kbd>,
          paste below and click <strong>Add to Queue</strong>. Repeat for each applicant, then <strong>Import All</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Left — paste & preview */}
        <div className="space-y-4">
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <ClipboardPaste className="h-4 w-4 text-muted-foreground" />
              Paste portal page text here
            </div>
            <Textarea
              className="font-mono text-xs min-h-[240px] resize-y bg-background"
              placeholder={"Paste the full page text from the MOH portal here…"}
              value={pasteText}
              onChange={e => setPasteText(e.target.value)}
            />

            {preview && (
              <div className={`rounded-md border p-3 text-sm space-y-3 ${preview._error ? "border-destructive/40 bg-destructive/5" : "border-green-500/40 bg-green-500/5"}`}>
                {preview._error ? (
                  <div className="flex items-center gap-2 text-destructive font-medium text-sm">
                    <AlertCircle className="h-4 w-4 shrink-0" /> {preview._error}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-medium text-sm">
                    <CheckCircle2 className="h-4 w-4 shrink-0" /> Parsed successfully
                  </div>
                )}

                {/* Personal */}
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Personal</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span><b className="text-foreground">PIN:</b> {preview.mohPin || "—"}</span>
                    <span><b className="text-foreground">Ghana Card:</b> {preview.ghanaCard || "—"}</span>
                    <span><b className="text-foreground">Surname:</b> {preview.surname || "—"}</span>
                    <span><b className="text-foreground">First Name:</b> {preview.firstName || "—"}</span>
                    <span><b className="text-foreground">Gender:</b> {preview.gender}</span>
                    <span><b className="text-foreground">DOB:</b> {preview.dateOfBirth || "—"}</span>
                    <span><b className="text-foreground">Birth Place:</b> {preview.birthPlace || "—"}</span>
                    <span><b className="text-foreground">Nationality:</b> {preview.nationality || "—"}</span>
                    <span className="col-span-2"><b className="text-foreground">Languages:</b> {preview.languages || "—"}</span>
                    <span className="col-span-2"><b className="text-foreground">Medical:</b> {preview.medicalCondition || "—"}</span>
                  </div>
                </div>

                {/* Academic */}
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Academic</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span><b className="text-foreground">Programme:</b> {preview.programme || "—"}</span>
                    <span><b className="text-foreground">Type:</b> {preview.applicationType || "—"}</span>
                    <span><b className="text-foreground">Aggregate:</b> {preview.aggregateGrade ?? "—"}</span>
                    <span><b className="text-foreground">WAEC subjects:</b> {preview.waecResults ? JSON.parse(preview.waecResults).length : 0}</span>
                  </div>
                </div>

                {/* Contact */}
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Contact & Location</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span><b className="text-foreground">Phone:</b> {preview.phoneNumber || "—"}</span>
                    <span><b className="text-foreground">Email:</b> {preview.email || "—"}</span>
                    <span className="col-span-2"><b className="text-foreground">Address:</b> {preview.residentialAddress || "—"}, {preview.city || "—"}</span>
                    <span><b className="text-foreground">Region:</b> {preview.region || "—"}</span>
                    <span><b className="text-foreground">District:</b> {preview.district || "—"}</span>
                    <span><b className="text-foreground">GPS:</b> {preview.digitalAddress || "—"}</span>
                  </div>
                </div>

                {/* Guardian */}
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Guardian</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span><b className="text-foreground">Name:</b> {preview.guardianName || "—"}</span>
                    <span><b className="text-foreground">Phone:</b> {preview.guardianPhone || "—"}</span>
                  </div>
                </div>
              </div>
            )}

            <Button className="w-full" disabled={!preview || !!preview._error} onClick={addToQueue}>
              Add to Queue ({queue.length} queued)
            </Button>
          </div>
        </div>

        {/* Right — queue */}
        <div className="space-y-4">
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Import Queue</span>
              <div className="flex items-center gap-2">
                {validCount   > 0 && <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">{validCount} ready</Badge>}
                {invalidCount > 0 && <Badge variant="destructive">{invalidCount} error</Badge>}
              </div>
            </div>

            {queue.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
                <Upload className="h-8 w-8 opacity-30" />
                <p className="text-sm">No applicants queued yet</p>
              </div>
            ) : (
              <div className="max-h-[360px] overflow-y-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Name</TableHead>
                      <TableHead className="text-xs">PIN</TableHead>
                      <TableHead className="text-xs">Programme</TableHead>
                      <TableHead className="text-xs">Agg.</TableHead>
                      <TableHead className="text-xs w-8"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {queue.map(a => (
                      <TableRow key={a.mohPin} className={a._error ? "bg-destructive/5" : ""}>
                        <TableCell className="text-xs py-2">
                          {a.surname}, {a.firstName}
                          {a._error && <p className="text-destructive text-[10px]">{a._error}</p>}
                        </TableCell>
                        <TableCell className="text-xs font-mono py-2">{a.mohPin}</TableCell>
                        <TableCell className="text-xs py-2">{a.programme}</TableCell>
                        <TableCell className="text-xs py-2">{a.aggregateGrade ?? "—"}</TableCell>
                        <TableCell className="py-2">
                          <button onClick={() => removeFromQueue(a.mohPin)} className="text-muted-foreground hover:text-destructive transition-colors">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Upsert toggle */}
            <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
              <Switch id="upsert" checked={upsert} onCheckedChange={setUpsert} />
              <div className="flex-1">
                <Label htmlFor="upsert" className="text-sm font-medium cursor-pointer">Update existing records</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {upsert
                    ? "Applicants already in the system will be updated with the new data."
                    : "Applicants already in the system will be skipped (safe default)."}
                </p>
              </div>
            </div>

            <Button className="w-full" disabled={validCount === 0 || importMutation.isPending} onClick={handleImport}>
              {importMutation.isPending
                ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Importing…</>
                : <><Upload className="h-4 w-4 mr-2" /> {upsert ? "Import / Update" : "Import All"} ({validCount} applicants)</>
              }
            </Button>
          </div>

          {result && (
            <div className="rounded-lg border bg-card p-4 space-y-2">
              <p className="text-sm font-medium">Last import result</p>
              <div className={`grid gap-2 text-sm ${result.updated ? "grid-cols-3" : "grid-cols-2"}`}>
                <div className="rounded-md bg-green-50 dark:bg-green-950 p-3 text-center">
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">{result.imported}</p>
                  <p className="text-xs text-muted-foreground">Imported</p>
                </div>
                {!!result.updated && (
                  <div className="rounded-md bg-blue-50 dark:bg-blue-950 p-3 text-center">
                    <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{result.updated}</p>
                    <p className="text-xs text-muted-foreground">Updated</p>
                  </div>
                )}
                <div className="rounded-md bg-muted p-3 text-center">
                  <p className="text-2xl font-bold">{result.skipped}</p>
                  <p className="text-xs text-muted-foreground">Skipped</p>
                </div>
              </div>
              {(result.errors ?? []).length > 0 && (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 space-y-1 max-h-40 overflow-y-auto">
                  {result.errors.map((e, i) => (
                    <p key={i} className="text-xs text-destructive">{e}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
