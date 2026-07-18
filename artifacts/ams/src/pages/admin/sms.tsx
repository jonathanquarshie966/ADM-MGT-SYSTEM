import * as React from "react"
import { useListSmsTemplates, useSendBulkSms, useListSmsLogs } from "@workspace/api-client-react/api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MessageSquare, Send, Clock, RefreshCw } from "lucide-react"

export default function SmsPage() {
  const { toast } = useToast()
  const { data: templates } = useListSmsTemplates()
  const { data: logs, refetch } = useListSmsLogs()
  const sendSms = useSendBulkSms({
    mutation: {
      onSuccess: (data) => {
        toast({
          title: "SMS Campaign Sent",
          description: `Successfully dispatched ${data.sent} messages.`
        })
        setMessage("")
        refetch()
      }
    }
  })

  const [message, setMessage] = React.useState("")
  const [filter, setFilter] = React.useState("all")

  const handleTemplateSelect = (val: string) => {
    const tmpl = templates?.find(t => t.id.toString() === val)
    if (tmpl) setMessage(tmpl.message)
  }

  const handleSend = () => {
    if (!message) return
    if (!confirm("Are you sure you want to send this bulk SMS campaign?")) return
    
    sendSms.mutate({
      data: {
        message,
        filter: filter === "all" ? { all: true } : { programme: filter }
      }
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bulk SMS</h1>
          <p className="text-muted-foreground mt-1">Communicate with applicants regarding schedules and results.</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="border-b bg-muted/20">
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Compose Message
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="space-y-2">
              <Label>Quick Templates</Label>
              <Select onValueChange={handleTemplateSelect}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Select a pre-written template" />
                </SelectTrigger>
                <SelectContent>
                  {templates?.map(t => (
                    <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>
                  ))}
                  {templates?.length === 0 && <SelectItem value="none" disabled>No templates available</SelectItem>}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Message Content</Label>
              <div className="relative">
                <textarea 
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 min-h-[150px] resize-y"
                  placeholder="Enter your message here... Use {name} or {date} as placeholders."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                <div className="absolute bottom-2 right-2 text-xs text-muted-foreground">
                  {message.length} chars
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Recipient Filter</Label>
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Applicants</SelectItem>
                  <SelectItem value="BSc Nursing">BSc Nursing Only</SelectItem>
                  <SelectItem value="Diploma in Midwifery">Diploma in Midwifery Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button 
              className="w-full" 
              size="lg" 
              onClick={handleSend}
              disabled={!message || sendSms.isPending}
            >
              {sendSms.isPending ? "Sending..." : <><Send className="mr-2 h-4 w-4" /> Send Bulk SMS</>}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm flex flex-col">
          <CardHeader className="border-b bg-muted/20 flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Recent Dispatch Log
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-auto max-h-[500px]">
            <Table>
              <TableHeader className="sticky top-0 bg-muted/90 backdrop-blur z-10">
                <TableRow>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Message Preview</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs?.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-mono text-xs">{log.recipient}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-xs" title={log.message}>
                      {log.message}
                    </TableCell>
                    <TableCell>
                      {log.status === "sent" ? (
                        <Badge variant="success" className="text-[10px]">Sent</Badge>
                      ) : log.status === "failed" ? (
                        <Badge variant="destructive" className="text-[10px]">Failed</Badge>
                      ) : (
                        <Badge variant="warning" className="text-[10px]">Pending</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {logs?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="h-32 text-center text-muted-foreground">
                      No SMS logs found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
