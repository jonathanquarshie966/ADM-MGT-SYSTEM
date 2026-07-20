import { useState } from "react"
import { useLocation } from "wouter"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useLogin } from "@workspace/api-client-react/api"
import { useAuth } from "@/hooks/use-auth"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"

// Admin — username + password
const adminSchema = z.object({
  identifier: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
})

// Panel interviewers — username + password
const panelSchema = z.object({
  identifier: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
})

// Applicants — MOH PIN + Serial Number
const applicantSchema = z.object({
  identifier: z.string().min(1, "MOH PIN is required"),
  password: z.string().min(1, "Serial Number is required"),
})

export default function LoginPage() {
  const [, setLocation] = useLocation()
  const { login } = useAuth()
  const loginMutation = useLogin()
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState<"admin" | "interviewer" | "applicant">("admin")

  const adminForm = useForm<z.infer<typeof adminSchema>>({
    resolver: zodResolver(adminSchema),
    defaultValues: { identifier: "", password: "" },
  })

  const panelForm = useForm<z.infer<typeof panelSchema>>({
    resolver: zodResolver(panelSchema),
    defaultValues: { identifier: "", password: "" },
  })

  const applicantForm = useForm<z.infer<typeof applicantSchema>>({
    resolver: zodResolver(applicantSchema),
    defaultValues: { identifier: "", password: "" },
  })

  const handleLogin = async (identifier: string, password: string, role: string) => {
    try {
      const response = await loginMutation.mutateAsync({
        data: { identifier, password, role },
      })
      login(response.token)
      if (response.user.role === "admin" || response.user.role === "principal") setLocation("/admin/dashboard")
      else if (response.user.role === "applicant") setLocation("/portal/status")
      else if (response.user.role === "accommodation") setLocation("/accommodation/requests")
      else setLocation("/interviewer/dashboard")
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Login Failed",
        description: error?.data?.error || "Invalid credentials. Please try again.",
      })
    }
  }

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">

      {/* ── Brand panel ─────────────────────────────────────────────────── */}
      <div
        className="flex-1 flex flex-col justify-center items-center relative overflow-hidden p-8"
        style={{
          background: "linear-gradient(160deg, hsl(142 65% 18%) 0%, hsl(142 58% 26%) 60%, hsl(142 55% 30%) 100%)",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.06]"
          style={{
            backgroundImage: "radial-gradient(circle at 2px 2px, white 1.5px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="absolute top-0 left-0 right-0 h-1" style={{ background: "hsl(43 90% 42%)" }} />

        <div className="relative z-10 max-w-sm text-center text-white">
          <div className="flex justify-center mb-7">
            <div
              className="rounded-full p-2 shadow-2xl"
              style={{ background: "rgba(255,255,255,0.12)", backdropFilter: "blur(2px)" }}
            >
              <img
                src="/logo.png"
                alt="College of Nursing and Midwifery, Tanoso"
                className="w-36 h-36 rounded-full object-cover drop-shadow-xl"
              />
            </div>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight leading-tight mb-3">
            Admissions Management<br />System
          </h1>
          <p className="text-white/75 text-base leading-relaxed">College of Nursing and Midwifery</p>
          <p className="text-white/60 text-sm mt-0.5">Tanoso – Ahafo Region</p>

          <div
            className="mt-8 inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold tracking-wide shadow-md"
            style={{ background: "hsl(43 90% 42%)", color: "hsl(142 65% 10%)" }}
          >
            <span>✦</span><span>Service with Dedication</span><span>✦</span>
          </div>

          <p
            className="mt-6 inline-block px-4 py-1.5 rounded-full border text-xs font-medium tracking-widest uppercase"
            style={{ borderColor: "rgba(255,255,255,0.25)", color: "rgba(255,255,255,0.7)" }}
          >
            2026 / 2027 Admissions Cycle
          </p>
        </div>
      </div>

      {/* ── Login panel ─────────────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md">
          <Card className="border-none shadow-none md:shadow-lg md:border bg-card">
            <CardHeader className="space-y-2 text-center md:text-left pb-4">
              <div className="flex justify-center md:hidden mb-2">
                <img src="/logo.png" alt="CNM Tanoso" className="w-16 h-16 rounded-full object-cover" />
              </div>
              <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
                Welcome Back
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                Select your role and sign in to continue.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
                <TabsList className="grid w-full grid-cols-3 mb-7 bg-muted">
                  <TabsTrigger value="admin">Admin</TabsTrigger>
                  <TabsTrigger value="interviewer">Panel</TabsTrigger>
                  <TabsTrigger value="applicant">Applicant</TabsTrigger>
                </TabsList>

                {/* ── Admin tab: username + password ── */}
                <TabsContent value="admin">
                  <Form {...adminForm}>
                    <form
                      onSubmit={adminForm.handleSubmit((v) => handleLogin(v.identifier, v.password, "admin"))}
                      className="space-y-5"
                    >
                      <FormField
                        control={adminForm.control}
                        name="identifier"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Username</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="admin"
                                autoComplete="username"
                                {...field}
                                className="bg-background h-11"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={adminForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Password</FormLabel>
                            <FormControl>
                              <Input
                                type="password"
                                placeholder="••••••••"
                                autoComplete="current-password"
                                {...field}
                                className="bg-background h-11"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button
                        type="submit"
                        className="w-full h-11 text-sm font-semibold"
                        disabled={loginMutation.isPending}
                      >
                        {loginMutation.isPending
                          ? <Loader2 className="h-4 w-4 animate-spin" />
                          : "Sign in as Admin"}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>

                {/* ── Panel tab: email + password ── */}
                <TabsContent value="interviewer">
                  <Form {...panelForm}>
                    <form
                      onSubmit={panelForm.handleSubmit((v) => handleLogin(v.identifier, v.password, "interviewer"))}
                      className="space-y-5"
                    >
                      <FormField
                        control={panelForm.control}
                        name="identifier"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Username</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="e.g. interviewer_a"
                                autoComplete="username"
                                {...field}
                                className="bg-background h-11"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={panelForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Password</FormLabel>
                            <FormControl>
                              <Input
                                type="password"
                                placeholder="••••••••"
                                autoComplete="current-password"
                                {...field}
                                className="bg-background h-11"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button
                        type="submit"
                        className="w-full h-11 text-sm font-semibold"
                        disabled={loginMutation.isPending}
                      >
                        {loginMutation.isPending
                          ? <Loader2 className="h-4 w-4 animate-spin" />
                          : "Access Panel"}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>

                {/* ── Applicant tab: MOH PIN + password ── */}
                <TabsContent value="applicant">
                  <Form {...applicantForm}>
                    <form
                      onSubmit={applicantForm.handleSubmit((v) => handleLogin(v.identifier, v.password, "applicant"))}
                      className="space-y-5"
                    >
                      <FormField
                        control={applicantForm.control}
                        name="identifier"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>MOH PIN</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="e.g. MOH001001"
                                autoComplete="username"
                                {...field}
                                className="bg-background h-11"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={applicantForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Serial Number</FormLabel>
                            <FormControl>
                              <Input
                                type="password"
                                placeholder="Enter your serial number"
                                autoComplete="current-password"
                                {...field}
                                className="bg-background h-11"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button
                        type="submit"
                        className="w-full h-11 text-sm font-semibold"
                        disabled={loginMutation.isPending}
                      >
                        {loginMutation.isPending
                          ? <Loader2 className="h-4 w-4 animate-spin" />
                          : "Check My Status"}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>

              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
