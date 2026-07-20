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
import { Plus, Pencil, Trash2, Loader2, KeyRound, Users, CheckSquare, Square } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

const ROLES = [
  { value: "admin",         label: "Admin" },
  { value: "principal",     label: "Principal" },
  { value: "interviewer_a", label: "Panel A" },
  { value: "interviewer_b", label: "Panel B" },
  { value: "interviewer_c", label: "Panel C" },
  { value: "accommodation", label: "Accommodation" },
]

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

  const { data: users, isLoading } = useListPanelUsers()

  const [showCreate, setShowCreate]   = React.useState(false)
  const [editUser, setEditUser]       = React.useState<PanelUser | null>(null)
  const [form, setForm]               = React.useState(emptyForm)
  const [editForm, setEditForm]       = React.useState({ name: "", email: "", password: "" })
  const [selected, setSelected]       = React.useState<Set<number>>(new Set())
  const [showBulkConfirm, setShowBulkConfirm] = React.useState(false)

  const createUser = useCreatePanelUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPanelUsersQueryKey() })
        setShowCreate(false); setForm(emptyForm)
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
        toast({ title: "User updated" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error || "Failed to update user" }),
    },
  })

  const deleteUser = useDeletePanelUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPanelUsersQueryKey() })
        toast({ title: "User deleted" })
      },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.data?.error || "Cannot delete user" }),
    },
  })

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
    if (editForm.name)     payload.name     = editForm.name
    if (editForm.email)    payload.email    = editForm.email
    if (editForm.password) payload.password = editForm.password
    if (Object.keys(payload).length === 0) {
      toast({ variant: "destructive", title: "No changes to save" }); return
    }
    if (editForm.password && editForm.password.length < 6) {
      toast({ variant: "destructive", title: "Password must be at least 6 characters" }); return
    }
    updateUser.mutate({ id: editUser.id, data: payload })
  }

  const openEdit = (u: PanelUser) => {
    setEditUser(u)
    setEditForm({ name: u.name, email: u.email ?? "", password: "" })
  }

  // Selection helpers
  const allIds = users?.map(u => u.id) ?? []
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
      try { await deleteUser.mutateAsync({ id }); deleted++ } catch {}
    }
    setSelected(new Set())
    toast({ title: `${deleted} user${deleted !== 1 ? "s" : ""} deleted` })
  }

  const handleSingleDelete = (u: PanelUser) => {
    if (confirm(`Delete user "${u.name}"? This cannot be undone.`)) {
      deleteUser.mutate({ id: u.id })
      setSelected(prev => { const next = new Set(prev); next.delete(u.id); return next })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Panel User Accounts</h1>
          <p className="text-muted-foreground mt-1">Create and manage admin and interviewer panel accounts.</p>
        </div>
        <Button className="flex items-center gap-2" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" /> Add User
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {ROLES.map(r => {
          const count = users?.filter(u => u.role === r.value).length ?? 0
          return (
            <div key={r.value} className="bg-card border rounded-lg p-4 shadow-sm flex items-center gap-3">
              <div className={`h-10 w-10 rounded-full flex items-center justify-center text-sm font-bold border ${ROLE_COLORS[r.value]}`}>
                {count}
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">{r.label}</p>
                <p className="text-sm font-semibold">{count === 1 ? "1 user" : `${count} users`}</p>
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
                <TableCell colSpan={6} className="h-32 text-center">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
                </TableCell>
              </TableRow>
            )}
            {!isLoading && users?.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                  No users found. Click "Add User" to create one.
                </TableCell>
              </TableRow>
            )}
            {users?.map(u => (
              <TableRow key={u.id} className={`group ${selected.has(u.id) ? "bg-primary/5" : ""}`}>
                <TableCell onClick={() => toggleOne(u.id)} className="cursor-pointer">
                  {selected.has(u.id)
                    ? <CheckSquare className="h-4 w-4 text-primary" />
                    : <Square className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />}
                </TableCell>
                <TableCell className="font-medium">{u.name}</TableCell>
                <TableCell className="font-mono text-sm">{u.username}</TableCell>
                <TableCell className="text-muted-foreground">{u.email || "—"}</TableCell>
                <TableCell>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${ROLE_COLORS[u.role] ?? ""}`}>
                    {ROLES.find(r => r.value === u.role)?.label ?? u.role}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="outline" size="sm" className="flex items-center gap-1" onClick={() => openEdit(u)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      variant="ghost" size="icon"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => handleSingleDelete(u)}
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

      {/* ── Bulk Delete Confirm ── */}
      <Dialog open={showBulkConfirm} onOpenChange={setShowBulkConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle className="text-destructive flex items-center gap-2"><Trash2 className="h-5 w-5" /> Delete {selected.size} Users?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This will permanently delete {selected.size} user account{selected.size !== 1 ? "s" : ""}. This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleBulkDelete} disabled={deleteUser.isPending}>
              {deleteUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : `Delete ${selected.size} Users`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Create User Dialog ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Create New User</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label>Full Name *</Label>
                <Input placeholder="e.g. Dr. Kwame Mensah" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Username *</Label>
                <Input placeholder="e.g. interviewer_d" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value.toLowerCase().replace(/\s/g,"_") }))} />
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
                <Input type="password" placeholder="Set a strong password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={createUser.isPending}>
                {createUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create User"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Edit User Dialog ── */}
      <Dialog open={editUser !== null} onOpenChange={() => setEditUser(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" /> Edit User — {editUser?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>New Password <span className="text-xs text-muted-foreground">(leave blank to keep current)</span></Label>
              <Input type="password" placeholder="Enter new password" value={editForm.password} onChange={e => setEditForm(f => ({ ...f, password: e.target.value }))} />
            </div>
            <div className="bg-muted/30 rounded-lg p-3 text-sm text-muted-foreground">
              <p><strong>Username:</strong> {editUser?.username}</p>
              <p><strong>Role:</strong> {ROLES.find(r => r.value === editUser?.role)?.label}</p>
              <p className="text-xs mt-1">Username and role cannot be changed after creation.</p>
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
    </div>
  )
}
