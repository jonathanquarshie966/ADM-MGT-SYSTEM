import * as React from "react"
import {
  useListPanelUsers,
  useCreatePanelUser,
  useUpdatePanelUser,
  useDeletePanelUser,
  getListPanelUsersQueryKey,
} from "@workspace/api-client-react/api"
import type { PanelUser } from "@workspace/api-client-react/api"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Plus, Pencil, Trash2, Loader2, KeyRound, CheckSquare, Square, Eye, EyeOff } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

const ROLES = [
  { value: "admin",         label: "Admin" },
  { value: "principal",     label: "Principal" },
  { value: "interviewer_a", label: "Panel A" },
  { value: "interviewer_b", label: "Panel B" },
  { value: "interviewer_c", label: "Panel C" },
  { value: "accommodation", label: "Accommodation" },
]

const PANEL_ROLES = ["interviewer_a", "interviewer_b", "interviewer_c"]
const PANEL_OFFSETS: Record<string, number> = {
  interviewer_a: 0,   // → 1, 2, 3
  interviewer_b: 3,   // → 4, 5, 6
  interviewer_c: 6,   // → 7, 8, 9
}

/** Compute the global interviewer number (1-9) for a user, or null if not a panel member. */
function interviewerNumber(allUsers: PanelUser[], userId: number): number | null {
  for (const role of PANEL_ROLES) {
    const members = allUsers
      .filter(u => u.role === role)
      .sort((a, b) => a.id - b.id)
    const idx = members.findIndex(u => u.id === userId)
    if (idx !== -1) return PANEL_OFFSETS[role] + idx + 1
  }
  return null
}

/** How many panel members are already in this panel (to hint what seat is next). */
function nextSeat(allUsers: PanelUser[], role: string): number {
  return allUsers.filter(u => u.role === role).length + 1
}

const ROLE_COLORS: Record<string, string> = {
  admin:         "bg-primary/10 text-primary border-primary/20",
  principal:     "bg-rose-50 text-rose-700 border-rose-200",
  interviewer_a: "bg-blue-50 text-blue-700 border-blue-200",
  interviewer_b: "bg-purple-50 text-purple-700 border-purple-200",
  interviewer_c: "bg-amber-50 text-amber-700 border-amber-200",
  accommodation: "bg-teal-50 text-teal-700 border-teal-200",
}

const emptyForm = { username: "", name: "", email: "", password: "", role: "interviewer_a" }

export default function UsersPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const { data: users = [], isLoading } = useListPanelUsers()

  // Create
  const [showCreate, setShowCreate] = React.useState(false)
  const [form, setForm] = React.useState(emptyForm)
  const [showCreatePw, setShowCreatePw] = React.useState(false)

  // Edit (name / email only)
  const [editUser, setEditUser] = React.useState<PanelUser | null>(null)
  const [editForm, setEditForm] = React.useState({ name: "", email: "" })

  // Reset password (separate dialog)
  const [resetUser, setResetUser] = React.useState<PanelUser | null>(null)
  const [resetPw, setResetPw] = React.useState("")
  const [resetConfirm, setResetConfirm] = React.useState("")
  const [showResetPw, setShowResetPw] = React.useState(false)

  // Bulk select
  const [selected, setSelected] = React.useState<Set<number>>(new Set())
  const [showBulkConfirm, setShowBulkConfirm] = React.useState(false)

  // ── Mutations ──────────────────────────────────────────────────────────────
  const createUser = useCreatePanelUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPanelUsersQueryKey() })
        setShowCreate(false)
        setForm(emptyForm)
        toast({ title: "User created successfully" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error || "Failed to create user" }),
    },
  })

  const updateUser = useUpdatePanelUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPanelUsersQueryKey() })
        setEditUser(null)
        setResetUser(null)
        toast({ title: "Saved" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error || "Failed to update" }),
    },
  })

  const deleteUser = useDeletePanelUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPanelUsersQueryKey() })
        setSelected(new Set())
        toast({ title: "User deleted" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error || "Cannot delete user" }),
    },
  })

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.username || !form.name || !form.password || !form.role) {
      toast({ variant: "destructive", title: "Username, name, password and role are required" }); return
    }
    if (form.password.length < 6) {
      toast({ variant: "destructive", title: "Password must be at least 6 characters" }); return
    }
    createUser.mutate({ data: form as any })
  }

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editUser) return
    const payload: Record<string, string> = {}
    if (editForm.name)  payload.name  = editForm.name
    if (editForm.email !== undefined) payload.email = editForm.email
    if (Object.keys(payload).length === 0) {
      toast({ variant: "destructive", title: "No changes to save" }); return
    }
    updateUser.mutate({ id: editUser.id, data: payload })
  }

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetUser) return
    if (resetPw.length < 6) {
      toast({ variant: "destructive", title: "Password must be at least 6 characters" }); return
    }
    if (resetPw !== resetConfirm) {
      toast({ variant: "destructive", title: "Passwords do not match" }); return
    }
    updateUser.mutate({ id: resetUser.id, data: { password: resetPw } })
  }

  const openEdit = (u: PanelUser) => {
    setEditUser(u)
    setEditForm({ name: u.name, email: u.email ?? "" })
  }

  const openReset = (u: PanelUser) => {
    setResetUser(u)
    setResetPw("")
    setResetConfirm("")
    setShowResetPw(false)
  }

  // Selection helpers
  const allIds = users.map(u => u.id)
  const allSelected = allIds.length > 0 && allIds.every(id => selected.has(id))
  const someSelected = allIds.some(id => selected.has(id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(allIds))
  const toggleOne = (id: number) => setSelected(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const handleBulkDelete = () => {
    const ids = [...selected]
    ids.forEach(id => deleteUser.mutate({ id }))
    setShowBulkConfirm(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Panel User Accounts</h1>
          <p className="text-muted-foreground mt-1">Manage admin, interviewer, and other staff accounts.</p>
        </div>
        <Button className="flex items-center gap-2" onClick={() => { setForm(emptyForm); setShowCreate(true) }}>
          <Plus className="h-4 w-4" /> Add User
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {ROLES.map(r => {
          const count = users.filter(u => u.role === r.value).length
          return (
            <div key={r.value} className="bg-card border rounded-lg p-3 shadow-sm flex items-center gap-3">
              <div className={`h-9 w-9 rounded-full flex items-center justify-center text-sm font-bold border ${ROLE_COLORS[r.value]}`}>
                {count}
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide leading-tight">{r.label}</p>
                <p className="text-xs font-semibold">{count === 1 ? "1 user" : `${count} users`}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Users table */}
      <div className="bg-card border rounded-lg shadow-sm overflow-hidden">
        {/* Bulk action bar */}
        {selected.size > 0 && (
          <div className="px-4 py-2.5 bg-destructive/5 border-b border-destructive/20 flex items-center gap-3">
            <span className="text-sm font-semibold text-destructive">{selected.size} selected</span>
            <Button
              size="sm" variant="destructive"
              className="h-7 text-xs flex items-center gap-1.5"
              onClick={() => setShowBulkConfirm(true)}
              disabled={deleteUser.isPending}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Selected
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs ml-auto" onClick={() => setSelected(new Set())}>
              Clear selection
            </Button>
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
              <TableHead className="w-12">#</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Username</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
                </TableCell>
              </TableRow>
            )}
            {!isLoading && users.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                  No users found. Click "Add User" to create one.
                </TableCell>
              </TableRow>
            )}
            {users.map(u => {
              const num = interviewerNumber(users, u.id)
              return (
                <TableRow key={u.id} className={`group ${selected.has(u.id) ? "bg-primary/5" : ""}`}>
                  <TableCell onClick={() => toggleOne(u.id)} className="cursor-pointer">
                    {selected.has(u.id)
                      ? <CheckSquare className="h-4 w-4 text-primary" />
                      : <Square className="h-4 w-4 text-muted-foreground/40 group-hover:text-muted-foreground" />}
                  </TableCell>
                  <TableCell className="text-center">
                    {num != null ? (
                      <span className="inline-flex items-center justify-center h-6 w-6 rounded-full text-xs font-bold bg-blue-100 text-blue-700 border border-blue-200">
                        {num}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/30 text-xs">—</span>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell className="font-mono text-sm text-muted-foreground">{u.username}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{u.email ?? <span className="italic text-muted-foreground/50">—</span>}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`text-xs ${ROLE_COLORS[u.role] ?? ""}`}>
                      {ROLES.find(r => r.value === u.role)?.label ?? u.role}
                      {num != null ? ` · #${num}` : ""}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        size="icon" variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        title="Edit name / email"
                        onClick={() => openEdit(u)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon" variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:text-amber-600"
                        title="Reset password"
                        onClick={() => openReset(u)}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon" variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        title="Delete user"
                        onClick={() => deleteUser.mutate({ id: u.id })}
                        disabled={deleteUser.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* Panel grouping hint */}
      {users.some(u => PANEL_ROLES.includes(u.role)) && (
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          {["interviewer_a", "interviewer_b", "interviewer_c"].map((role, ri) => {
            const members = users.filter(u => u.role === role).sort((a, b) => a.id - b.id)
            if (members.length === 0) return null
            const offset = PANEL_OFFSETS[role]
            return (
              <div key={role} className="bg-card border rounded-lg px-3 py-2 shadow-sm">
                <p className="font-semibold mb-1" style={{ color: ["#1d4ed8","#7c3aed","#b45309"][ri] }}>
                  Panel {["A","B","C"][ri]}
                </p>
                {members.map((m, i) => (
                  <p key={m.id}><span className="font-mono font-bold">#{offset + i + 1}</span> — {m.name}</p>
                ))}
              </div>
            )
          })}
        </div>
      )}

      {/* ── Bulk Delete Confirm ── */}
      <Dialog open={showBulkConfirm} onOpenChange={setShowBulkConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete {selected.size} users?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">This action cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleBulkDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Create User Dialog ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Plus className="h-5 w-5" /> Create New User</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Username *</Label>
                <Input placeholder="e.g. panel_a1" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Full Name *</Label>
                <Input placeholder="Full name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Email <span className="text-xs text-muted-foreground">(optional)</span></Label>
                <Input type="email" placeholder="email@example.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Role *</Label>
                <Select value={form.role} onValueChange={v => setForm(f => ({ ...f, role: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Password * <span className="text-xs text-muted-foreground">(min 6 characters)</span></Label>
                <div className="relative">
                  <Input
                    type={showCreatePw ? "text" : "password"}
                    placeholder="Set a strong password"
                    value={form.password}
                    onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowCreatePw(v => !v)}
                    tabIndex={-1}
                  >
                    {showCreatePw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
            {/* Seat hint for panel roles */}
            {PANEL_ROLES.includes(form.role) && (
              <p className="text-xs text-muted-foreground bg-muted/30 rounded px-3 py-2">
                This will be <strong>Interviewer #{PANEL_OFFSETS[form.role] + nextSeat(users, form.role)}</strong> in {ROLES.find(r => r.value === form.role)?.label}.
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={createUser.isPending}>
                {createUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create User"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Edit User Dialog (name / email only) ── */}
      <Dialog open={editUser !== null} onOpenChange={() => setEditUser(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Pencil className="h-4 w-4" /> Edit — {editUser?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Email <span className="text-xs text-muted-foreground">(optional)</span></Label>
              <Input type="email" value={editForm.email} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))} placeholder="email@example.com" />
            </div>
            <div className="bg-muted/30 rounded-lg p-3 text-sm text-muted-foreground">
              <p><strong>Username:</strong> {editUser?.username}</p>
              <p><strong>Role:</strong> {ROLES.find(r => r.value === editUser?.role)?.label}</p>
              <p className="text-xs mt-1">To change the password, use the <KeyRound className="inline h-3 w-3" /> Reset Password button.</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditUser(null)}>Cancel</Button>
              <Button type="submit" disabled={updateUser.isPending}>
                {updateUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Reset Password Dialog ── */}
      <Dialog open={resetUser !== null} onOpenChange={() => setResetUser(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-600" />
              Reset Password — {resetUser?.name}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>New Password <span className="text-xs text-muted-foreground">(min 6 characters)</span></Label>
              <div className="relative">
                <Input
                  type={showResetPw ? "text" : "password"}
                  placeholder="Enter new password"
                  value={resetPw}
                  onChange={e => setResetPw(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowResetPw(v => !v)}
                  tabIndex={-1}
                >
                  {showResetPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Confirm New Password</Label>
              <Input
                type="password"
                placeholder="Repeat new password"
                value={resetConfirm}
                onChange={e => setResetConfirm(e.target.value)}
                required
              />
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-800">
              The user will need to use this new password on their next login.
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetUser(null)}>Cancel</Button>
              <Button type="submit" disabled={updateUser.isPending} className="bg-amber-600 hover:bg-amber-700">
                {updateUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Reset Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
