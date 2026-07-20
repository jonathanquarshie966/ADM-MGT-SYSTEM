import * as React from "react"
import { useRoute, useLocation } from "wouter"
import { useGetApplicant, useGetInterviewScore, useUpsertInterviewScore, useGetAptitudeScore } from "@workspace/api-client-react/api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ArrowLeft, Save, ShieldAlert, CheckCircle2 } from "lucide-react"

export default function AssessmentFormPage() {
  const [, params] = useRoute("/interviewer/applicants/:id/score")
  const [, setLocation] = useLocation()
  const id = Number(params?.id)
  const { toast } = useToast()

  const { data: applicant } = useGetApplicant(id, { query: { enabled: !!id } })
  const { data: existingScore, isLoading: scoreLoading } = useGetInterviewScore(id, { query: { enabled: !!id } })
  const { data: aptitude } = useGetAptitudeScore(id, { query: { enabled: !!id } })

  // Fetch lock status — include auth token so requireAuth passes
  const [globalLocked, setGlobalLocked] = React.useState(false)
  React.useEffect(() => {
    const token = localStorage.getItem("ams_token")
    fetch("/api/scores/lock-status", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(r => r.json())
      .then(data => setGlobalLocked(data.locked ?? false))
      .catch(() => {})
  }, [])

  const saveMutation = useUpsertInterviewScore()

  const [scores, setScores] = React.useState({
    appearance: 0,
    communicationSkills: 0,
    professionalAttitude: 0,
    knowledgeCriticalThinking: 0,
    generalPerformance: 0
  })

  // Initialize form with existing scores
  React.useEffect(() => {
    if (existingScore) {
      setScores({
        appearance: existingScore.appearance,
        communicationSkills: existingScore.communicationSkills,
        professionalAttitude: existingScore.professionalAttitude,
        knowledgeCriticalThinking: existingScore.knowledgeCriticalThinking,
        generalPerformance: existingScore.generalPerformance
      })
    }
  }, [existingScore])

  const handleInputChange = (field: keyof typeof scores, value: string, max: number) => {
    if (value === "") {
      setScores(prev => ({ ...prev, [field]: 0 }))
      return
    }
    const num = parseInt(value)
    if (!isNaN(num) && num >= 0 && num <= max) {
      setScores(prev => ({ ...prev, [field]: num }))
    }
  }

  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0)
  // isLocked: either the global admin lock is on, or the API-returned score says locked
  const isLocked = globalLocked || (existingScore?.locked === true)

  const handleSave = async () => {
    try {
      await saveMutation.mutateAsync({
        applicantId: id,
        data: scores
      })
      toast({
        title: "Scores Saved",
        description: "Assessment completed successfully.",
      })
      window.history.back()
    } catch (e: any) {
      // Extract the actual API error message — ApiError has .data.error or .message
      const apiMsg =
        (e?.data as any)?.error ||
        (e?.data as any)?.message ||
        e?.message ||
        "Failed to save scores."
      toast({
        variant: "destructive",
        title: "Could not save scores",
        description: apiMsg,
      })
    }
  }

  if (!applicant) return null

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Interview Assessment</h1>
          <p className="text-muted-foreground mt-1">Record scores for {applicant.surname}, {applicant.firstName}</p>
        </div>
      </div>

      {isLocked && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive p-4 rounded-lg flex items-center gap-3 shadow-sm">
          <ShieldAlert className="h-5 w-5" />
          <div>
            <p className="font-semibold">Scores Locked</p>
            <p className="text-sm mt-0.5">Score submission has been locked by an administrator. Please contact the admin to unlock.</p>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-6 items-start">
        <div className="md:col-span-2 space-y-6">
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="bg-muted/20 border-b">
              <CardTitle>Grading Rubric</CardTitle>
              <CardDescription>Enter marks carefully according to the college standard.</CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              
              <div className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-9">
                  <Label className="text-base font-semibold">Appearance & Grooming</Label>
                  <p className="text-sm text-muted-foreground">Professional attire, neatness, posture.</p>
                </div>
                <div className="col-span-3 flex items-center gap-2">
                  <Input 
                    type="number" 
                    className="text-right text-lg font-mono h-12" 
                    value={scores.appearance || ""}
                    onChange={e => handleInputChange("appearance", e.target.value, 5)}
                    disabled={isLocked}
                    placeholder="0"
                  />
                  <span className="text-muted-foreground font-medium">/ 5</span>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4 items-center pt-4 border-t">
                <div className="col-span-9">
                  <Label className="text-base font-semibold">Communication Skills</Label>
                  <p className="text-sm text-muted-foreground">Clarity of expression, language proficiency, listening skills.</p>
                </div>
                <div className="col-span-3 flex items-center gap-2">
                  <Input 
                    type="number" 
                    className="text-right text-lg font-mono h-12" 
                    value={scores.communicationSkills || ""}
                    onChange={e => handleInputChange("communicationSkills", e.target.value, 10)}
                    disabled={isLocked}
                    placeholder="0"
                  />
                  <span className="text-muted-foreground font-medium">/ 10</span>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4 items-center pt-4 border-t">
                <div className="col-span-9">
                  <Label className="text-base font-semibold">Professional Attitude</Label>
                  <p className="text-sm text-muted-foreground">Empathy, ethical considerations, passion for nursing/midwifery.</p>
                </div>
                <div className="col-span-3 flex items-center gap-2">
                  <Input 
                    type="number" 
                    className="text-right text-lg font-mono h-12" 
                    value={scores.professionalAttitude || ""}
                    onChange={e => handleInputChange("professionalAttitude", e.target.value, 10)}
                    disabled={isLocked}
                    placeholder="0"
                  />
                  <span className="text-muted-foreground font-medium">/ 10</span>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4 items-center pt-4 border-t">
                <div className="col-span-9">
                  <Label className="text-base font-semibold">Knowledge & Critical Thinking</Label>
                  <p className="text-sm text-muted-foreground">General knowledge, problem-solving, situational judgment.</p>
                </div>
                <div className="col-span-3 flex items-center gap-2">
                  <Input 
                    type="number" 
                    className="text-right text-lg font-mono h-12" 
                    value={scores.knowledgeCriticalThinking || ""}
                    onChange={e => handleInputChange("knowledgeCriticalThinking", e.target.value, 10)}
                    disabled={isLocked}
                    placeholder="0"
                  />
                  <span className="text-muted-foreground font-medium">/ 10</span>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4 items-center pt-4 border-t">
                <div className="col-span-9">
                  <Label className="text-base font-semibold text-primary">General Interview Performance</Label>
                  <p className="text-sm text-muted-foreground">Overall impression, confidence, maturity.</p>
                </div>
                <div className="col-span-3 flex items-center gap-2">
                  <Input 
                    type="number" 
                    className="text-right text-lg font-mono h-12 border-primary ring-primary" 
                    value={scores.generalPerformance || ""}
                    onChange={e => handleInputChange("generalPerformance", e.target.value, 15)}
                    disabled={isLocked}
                    placeholder="0"
                  />
                  <span className="text-muted-foreground font-medium">/ 15</span>
                </div>
              </div>

            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 md:sticky top-6">
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-3 border-b bg-primary/5">
              <CardTitle className="text-lg">Applicant Info</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-sm">
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">PIN</span>
                <span className="font-mono font-medium">{applicant.mohPin}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Programme</span>
                <span className="font-medium text-right max-w-[150px] truncate" title={applicant.programme}>{applicant.programme}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Gender</span>
                <span className="font-medium">{applicant.gender}</span>
              </div>
              <div className="flex justify-between items-center pt-1">
                <span className="text-muted-foreground">Aptitude Score</span>
                {aptitude?.score != null
                  ? <span className="font-bold text-base text-primary bg-primary/10 px-2.5 py-0.5 rounded-full">{aptitude.score} / 50</span>
                  : <span className="text-xs text-muted-foreground italic">Not recorded</span>
                }
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-primary/20 shadow-md overflow-hidden bg-gradient-to-b from-card to-primary/5">
            <CardContent className="p-6 text-center">
              <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-2">Live Total</p>
              <div className="text-6xl font-black text-primary tracking-tighter">
                {totalScore}
              </div>
              <p className="text-sm text-muted-foreground mt-2 font-medium">Out of 50</p>
              
              <Button 
                className="w-full mt-6 h-12 text-base font-semibold shadow-sm"
                onClick={handleSave}
                disabled={isLocked || saveMutation.isPending}
              >
                {saveMutation.isPending ? "Saving..." : <><Save className="mr-2 h-5 w-5" /> Submit Assessment</>}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
