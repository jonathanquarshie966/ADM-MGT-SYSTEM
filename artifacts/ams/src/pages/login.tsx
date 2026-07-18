import { useState } from "react"
import { useLocation } from "wouter"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useLogin } from "@workspace/api-client-react/api"
import { useAuth } from "@/hooks/use-auth"
import { ShieldCheck, Loader2 } from "lucide-react"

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

const adminSchema = z.object({
  identifier: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
})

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

  const applicantForm = useForm<z.infer<typeof applicantSchema>>({
    resolver: zodResolver(applicantSchema),
    defaultValues: { identifier: "", password: "" },
  })

  const onSubmit = async (values: { identifier: string; password: string }) => {
    try {
      const response = await loginMutation.mutateAsync({
        data: {
          identifier: values.identifier,
          password: values.password,
          role: activeTab,
        },
      })
      
      login(response.token)
      
      // Redirect based on role returned
      if (response.user.role === "admin") {
        setLocation("/admin/dashboard")
      } else if (response.user.role === "applicant") {
        setLocation("/portal/status")
      } else {
        setLocation("/interviewer/dashboard")
      }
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
      {/* Brand Side */}
      <div className="flex-1 bg-primary text-primary-foreground p-8 flex flex-col justify-center items-center relative overflow-hidden">
        {/* Subtle pattern background */}
        <div className="absolute inset-0 opacity-5 pointer-events-none" 
             style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '32px 32px' }}>
        </div>
        
        <div className="relative z-10 max-w-md text-center">
          <ShieldCheck className="w-24 h-24 mx-auto mb-8 text-primary-foreground/90" />
          <h1 className="text-4xl font-bold tracking-tight mb-4">Admissions Management System</h1>
          <p className="text-primary-foreground/80 text-lg leading-relaxed">
            College of Nursing and Midwifery, Tanoso
          </p>
          <div className="mt-12 inline-block px-4 py-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 text-sm font-medium">
            2026/2027 Admissions Cycle
          </div>
        </div>
      </div>

      {/* Login Side */}
      <div className="flex-1 flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md">
          <Card className="border-none shadow-none md:shadow-lg md:border bg-card">
            <CardHeader className="space-y-2 text-center md:text-left">
              <CardTitle className="text-3xl font-bold tracking-tight text-foreground">Welcome Back</CardTitle>
              <CardDescription className="text-muted-foreground text-base">
                Please select your role and sign in to continue.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
                <TabsList className="grid w-full grid-cols-3 mb-8 bg-muted">
                  <TabsTrigger value="admin">Admin</TabsTrigger>
                  <TabsTrigger value="interviewer">Panel</TabsTrigger>
                  <TabsTrigger value="applicant">Applicant</TabsTrigger>
                </TabsList>

                <TabsContent value="admin">
                  <Form {...adminForm}>
                    <form onSubmit={adminForm.handleSubmit(onSubmit)} className="space-y-5">
                      <FormField
                        control={adminForm.control}
                        name="identifier"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground">Username</FormLabel>
                            <FormControl>
                              <Input placeholder="admin" {...field} className="bg-background h-12" />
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
                            <FormLabel className="text-foreground">Password</FormLabel>
                            <FormControl>
                              <Input type="password" placeholder="••••••••" {...field} className="bg-background h-12" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button 
                        type="submit" 
                        className="w-full h-12 text-base font-medium mt-6" 
                        disabled={loginMutation.isPending}
                      >
                        {loginMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Sign in as Admin"}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>

                <TabsContent value="interviewer">
                  <Form {...adminForm}>
                    <form onSubmit={adminForm.handleSubmit(onSubmit)} className="space-y-5">
                      <FormField
                        control={adminForm.control}
                        name="identifier"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground">Interviewer ID</FormLabel>
                            <FormControl>
                              <Input placeholder="panel_a" {...field} className="bg-background h-12" />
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
                            <FormLabel className="text-foreground">PIN Code</FormLabel>
                            <FormControl>
                              <Input type="password" placeholder="••••" {...field} className="bg-background h-12" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button 
                        type="submit" 
                        className="w-full h-12 text-base font-medium mt-6" 
                        disabled={loginMutation.isPending}
                      >
                        {loginMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Access Panel"}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>

                <TabsContent value="applicant">
                  <Form {...applicantForm}>
                    <form onSubmit={applicantForm.handleSubmit(onSubmit)} className="space-y-5">
                      <FormField
                        control={applicantForm.control}
                        name="identifier"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground">MOH PIN</FormLabel>
                            <FormControl>
                              <Input placeholder="e.g. 123456789" {...field} className="bg-background h-12" />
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
                            <FormLabel className="text-foreground">Serial Number</FormLabel>
                            <FormControl>
                              <Input type="password" placeholder="e.g. SN-987654" {...field} className="bg-background h-12" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button 
                        type="submit" 
                        className="w-full h-12 text-base font-medium mt-6" 
                        disabled={loginMutation.isPending}
                      >
                        {loginMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Check Status"}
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
