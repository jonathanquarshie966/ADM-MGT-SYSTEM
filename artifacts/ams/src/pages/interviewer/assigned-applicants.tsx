import * as React from "react"
import { useGetMyAssignedApplicants } from "@workspace/api-client-react/api"
import { Link } from "wouter"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Users, FileEdit } from "lucide-react"

export default function AssignedApplicantsPage() {
  const { data, isLoading } = useGetMyAssignedApplicants()

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 border-b pb-4">
        <div className="p-3 bg-primary/10 text-primary rounded-lg">
          <Users className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Today's Applicants</h1>
          <p className="text-muted-foreground mt-1">
            Candidates scheduled for your panel today —{" "}
            {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.
          </p>
        </div>
      </div>

      <div className="bg-card border rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto"><Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Time / Group</TableHead>
              <TableHead>Applicant Name</TableHead>
              <TableHead>MOH PIN</TableHead>
              <TableHead>Programme</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">Loading applicants...</TableCell>
              </TableRow>
            ) : data?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">No applicants currently assigned to you.</TableCell>
              </TableRow>
            ) : (
              data?.map((applicant) => (
                <TableRow key={applicant.id} className={applicant.hasScore ? "bg-muted/10" : ""}>
                  <TableCell>
                    <div className="font-medium">{applicant.interviewDate}</div>
                    <div className="text-xs text-muted-foreground">Grp: {applicant.interviewGroup}</div>
                  </TableCell>
                  <TableCell className="font-medium">{applicant.surname}, {applicant.firstName}</TableCell>
                  <TableCell className="font-mono text-sm">{applicant.mohPin}</TableCell>
                  <TableCell>{applicant.programme}</TableCell>
                  <TableCell>
                    {applicant.hasScore ? (
                      <Badge variant="success">Scored</Badge>
                    ) : (
                      <Badge variant="warning">Not Scored</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/interviewer/applicants/${applicant.id}/score`} className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2">
                      <FileEdit className="mr-2 h-4 w-4" />
                      {applicant.hasScore ? "Edit Score" : "Assess"}
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table></div>
      </div>
    </div>
  )
}
