import * as React from "react"
import { useImportApplicants } from "@workspace/api-client-react/api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  ClipboardPaste, Upload, Trash2, CheckCircle2, AlertCircle, Loader2,
} from "lucide-react"

// ── Types ────────────────────────────────────────────────────────────────────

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
  // parse metadata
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
  return raw // pass through if unknown — will show as a warning
}

// ── Parser ───────────────────────────────────────────────────────────────────

const between = (
  lines: string[],
  label: string,
  nextLabels: string[],
): string => {
  const idx = lines.findIndex(l => l.trim() === label)
  if (idx === -1) return ""
  // Collect subsequent lines until we hit the next known label
  const chunks: string[] = []
  for (let i = idx + 1; i < lines.length; i++) {
    if (nextLabels.some(nl => lines[i].trim() === nl)) break
    const v = lines[i].trim()
    if (v) chunks.push(v)
  }
  return chunks.join(" ")
}

const parsePortalText = (raw: string): ParsedApplicant => {
  const lines = raw.split(/\r?\n/)

  const mohPin      = between(lines, "Application PIN",  ["Profile photo", "Program Details", "Program Type"])
  const progRaw     = between(lines, "Program Name",     ["Academic Details", "Application Type"])
  const programme   = progRaw ? mapProgramme(progRaw) : ""
  const firstName   = between(lines, "Given Names",      ["Surname"])
  const surname     = between(lines, "Surname",          ["Ghana Card"])
  const otherNames  = ""  // portal doesn't split middle names
  const genderRaw   = between(lines, "Gender",           ["Date of Birth"])
  const gender      = genderRaw.toUpperCase().startsWith("F") ? "Female" : "Male"
  const phoneNumber = between(lines, "Primary Phone",    ["Email Address"])
  const email       = between(lines, "Email Address",    ["Parent/Guardian/Next of Kin", "Full Name"])
  const region      = between(lines, "Region",           ["District"])
  const district    = between(lines, "District",         ["Digital Address"])

  const missing: string[] = []
  if (!mohPin)    missing.push("Application PIN")
  if (!surname)   missing.push("Surname")
  if (!firstName) missing.push("Given Names")
  if (!programme) missing.push("Program Name")

  return {
    mohPin,
    serialNumber: mohPin,   // use MOH PIN as serial number (both are unique identifiers)
    surname,
    firstName,
    otherNames: otherNames || undefined,
    gender,
    programme,
    phoneNumber: phoneNumber || undefined,
    email: email || undefined,
    region: region || undefined,
    district: district || undefined,
    _raw: raw,
    _error: missing.length ? `Missing: ${missing.join(", ")}` : undefined,
  }
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function ImportApplicantsPage() {
  const { toast } = useToast()
  const importMutation = useImportApplicants()

  const [pasteText, setPasteText]     = React.useState("")
  const [queue, setQueue]             = React.useState<ParsedApplicant[]>([])
  const [result, setResult]           = React.useState<{ imported: number; skipped: number; errors: string[] } | null>(null)

  // Preview parsed result before adding to queue
  const preview = React.useMemo(() => {
    if (!pasteText.trim()) return null
    return parsePortalText(pasteText)
  }, [pasteText])

  const addToQueue = () => {
    if (!preview) return
    if (queue.some(q => q.mohPin === preview.mohPin)) {
      toast({ variant: "destructive", title: "Already queued", description: `${preview.mohPin} is already in the import list.` })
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
      {
        data: {
          applicants: valid.map(({ _raw, _error, ...rest }) => rest as any),
        },
      },
      {
        onSuccess: (data) => {
          setResult(data)
          // Remove successfully imported entries from queue
          setQueue(prev => prev.filter(a =>
            data.errors?.some((e: string) => e.includes(a.mohPin))
          ))
          toast({
            title: "Import complete",
            description: `${data.imported} imported, ${data.skipped} skipped.`,
          })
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
          Open each applicant's page on the MOH portal, select all the text (<kbd className="px-1 py-0.5 rounded border bg-muted text-xs font-mono">Ctrl+A</kbd> then <kbd className="px-1 py-0.5 rounded border bg-muted text-xs font-mono">Ctrl+C</kbd>), paste it below, and click <strong>Add to Queue</strong>. Repeat for each applicant, then click <strong>Import All</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Left — paste area */}
        <div className="space-y-4">
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <ClipboardPaste className="h-4 w-4 text-muted-foreground" />
              Paste portal page text here
            </div>
            <Textarea
              className="font-mono text-xs min-h-[260px] resize-y bg-background"
              placeholder={"Paste the full page text from the MOH portal here…\n\nExample:\nApplication PIN\nMOH9TT7UFNS1\nProgram Name\nREGISTERED MIDWIFERY\nGiven Names\nFAUSTINA\nSurname\nABAGNA\n…"}
              value={pasteText}
              onChange={e => setPasteText(e.target.value)}
            />

            {/* Live preview */}
            {preview && (
              <div className={`rounded-md border p-3 text-sm space-y-2 ${preview._error ? "border-destructive/40 bg-destructive/5" : "border-green-500/40 bg-green-500/5"}`}>
                {preview._error ? (
                  <div className="flex items-center gap-2 text-destructive font-medium">
                    <AlertCircle className="h-4 w-4 shrink-0" /> {preview._error}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-medium">
                    <CheckCircle2 className="h-4 w-4 shrink-0" /> Parsed successfully
                  </div>
                )}
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span><span className="font-medium text-foreground">PIN:</span> {preview.mohPin || "—"}</span>
                  <span><span className="font-medium text-foreground">Programme:</span> {preview.programme || "—"}</span>
                  <span><span className="font-medium text-foreground">Surname:</span> {preview.surname || "—"}</span>
                  <span><span className="font-medium text-foreground">First name:</span> {preview.firstName || "—"}</span>
                  <span><span className="font-medium text-foreground">Gender:</span> {preview.gender}</span>
                  <span><span className="font-medium text-foreground">Phone:</span> {preview.phoneNumber || "—"}</span>
                  <span><span className="font-medium text-foreground">Email:</span> {preview.email || "—"}</span>
                  <span><span className="font-medium text-foreground">Region:</span> {preview.region || "—"}</span>
                </div>
              </div>
            )}

            <Button
              className="w-full"
              disabled={!preview || !!preview._error}
              onClick={addToQueue}
            >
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
                {validCount > 0   && <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">{validCount} ready</Badge>}
                {invalidCount > 0 && <Badge variant="destructive">{invalidCount} error</Badge>}
              </div>
            </div>

            {queue.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
                <Upload className="h-8 w-8 opacity-30" />
                <p className="text-sm">No applicants queued yet</p>
              </div>
            ) : (
              <div className="max-h-[320px] overflow-y-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Name</TableHead>
                      <TableHead className="text-xs">PIN</TableHead>
                      <TableHead className="text-xs">Programme</TableHead>
                      <TableHead className="text-xs w-8"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {queue.map(a => (
                      <TableRow key={a.mohPin} className={a._error ? "bg-destructive/5" : ""}>
                        <TableCell className="text-xs py-2">
                          {a.surname}, {a.firstName}
                          {a._error && (
                            <p className="text-destructive text-[10px]">{a._error}</p>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-mono py-2">{a.mohPin}</TableCell>
                        <TableCell className="text-xs py-2">{a.programme}</TableCell>
                        <TableCell className="py-2">
                          <button
                            onClick={() => removeFromQueue(a.mohPin)}
                            className="text-muted-foreground hover:text-destructive transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <Button
              className="w-full"
              disabled={validCount === 0 || importMutation.isPending}
              onClick={handleImport}
            >
              {importMutation.isPending ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Importing…</>
              ) : (
                <><Upload className="h-4 w-4 mr-2" /> Import All ({validCount} applicants)</>
              )}
            </Button>
          </div>

          {/* Result summary */}
          {result && (
            <div className="rounded-lg border bg-card p-4 space-y-2">
              <p className="text-sm font-medium">Last import result</p>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-md bg-green-50 dark:bg-green-950 p-3 text-center">
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">{result.imported}</p>
                  <p className="text-xs text-muted-foreground">Imported</p>
                </div>
                <div className="rounded-md bg-muted p-3 text-center">
                  <p className="text-2xl font-bold">{result.skipped}</p>
                  <p className="text-xs text-muted-foreground">Skipped (duplicates)</p>
                </div>
              </div>
              {result.errors?.length > 0 && (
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
