import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { CATEGORIES, UserAccount } from '@/lib/types';
import { getOverallStock, getAllSales, getBranchTotalStock, getBranchTotalSales } from '@/lib/store';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Package, TrendingUp, Store, ArrowRight, Plus, Pencil, Trash2, X, Check, Users, Shield, Building2 } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { toast } from 'sonner';

export default function DashboardPage() {
  const { branches, addBranch, updateBranchName, removeBranch } = useData();
  const { users, addUser, updateUser, deleteUser } = useAuth();
  const [newBranchName, setNewBranchName] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  // User management state
  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userForm, setUserForm] = useState({ username: '', password: '', role: 'branch' as 'admin' | 'branch', branchId: '' });

  const overallStock = getOverallStock(branches);
  const allSales = getAllSales(branches);

  const categoryTotals: { name: string; total: number }[] = [];
  for (const [cat] of Object.entries(CATEGORIES)) {
    let total = 0;
    const catMap = overallStock.get(cat);
    if (catMap) {
      catMap.forEach(sizeMap => sizeMap.forEach(qty => { total += qty; }));
    }
    categoryTotals.push({ name: cat, total });
  }

  const grandTotal = categoryTotals.reduce((s, c) => s + c.total, 0);
  const totalSales = allSales.length;
  const totalRevenue = allSales.reduce((s, sale) => s + sale.price, 0);

  const COLORS = ['hsl(220,80%,55%)', 'hsl(160,60%,45%)', 'hsl(38,92%,50%)'];

  const handleAdd = () => {
    if (newBranchName.trim()) {
      addBranch(newBranchName.trim());
      setNewBranchName('');
      setShowAdd(false);
      toast.success('Branch added');
    }
  };

  const handleEdit = (id: string) => {
    if (editName.trim()) {
      updateBranchName(id, editName.trim());
      setEditingId(null);
      toast.success('Branch renamed');
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('Delete this branch and all its data?')) {
      removeBranch(id);
      toast.success('Branch deleted');
    }
  };

  const handleSaveUser = () => {
    if (!userForm.username.trim() || !userForm.password.trim()) return;
    if (userForm.role === 'branch' && !userForm.branchId) return;
    if (editingUserId) {
      updateUser(editingUserId, {
        username: userForm.username,
        password: userForm.password,
        role: userForm.role,
        branchId: userForm.role === 'admin' ? null : userForm.branchId,
      });
      setEditingUserId(null);
      toast.success('User updated');
    } else {
      addUser({
        username: userForm.username,
        password: userForm.password,
        role: userForm.role,
        branchId: userForm.role === 'admin' ? null : userForm.branchId,
      });
      toast.success('User created');
    }
    setUserForm({ username: '', password: '', role: 'branch', branchId: '' });
    setShowUserForm(false);
  };

  const handleEditUser = (user: UserAccount) => {
    setEditingUserId(user.id);
    setUserForm({ username: user.username, password: user.password, role: user.role, branchId: user.branchId || '' });
    setShowUserForm(true);
  };

  const handleDeleteUser = (id: string) => {
    if (confirm('Delete this user?')) {
      deleteUser(id);
      toast.success('User deleted');
    }
  };

  return (
    <AppLayout title="Dashboard">
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Stock', value: grandTotal.toLocaleString(), icon: Package, gradient: 'gradient-primary' },
            { label: 'Branches', value: branches.length, icon: Store, gradient: 'gradient-accent' },
            { label: 'Total Sales', value: totalSales, icon: TrendingUp, gradient: 'gradient-warning' },
            { label: 'Revenue', value: `₹${totalRevenue.toLocaleString()}`, icon: TrendingUp, gradient: 'gradient-primary' },
          ].map((stat, i) => (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className="glass-card rounded-xl p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{stat.label}</p>
                  <p className="text-2xl font-bold mt-1">{stat.value}</p>
                </div>
                <div className={`w-10 h-10 rounded-xl ${stat.gradient} flex items-center justify-center`}>
                  <stat.icon className="w-5 h-5 text-primary-foreground" />
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="glass-card rounded-xl p-5">
            <h3 className="font-semibold mb-4">Stock by Category</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={categoryTotals}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', color: 'hsl(var(--foreground))' }} />
                <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                  {categoryTotals.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="glass-card rounded-xl p-5">
            <h3 className="font-semibold mb-4">Category Distribution</h3>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={categoryTotals.filter(c => c.total > 0)} dataKey="total" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {categoryTotals.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', color: 'hsl(var(--foreground))' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Overall Stock Summary */}
        <div className="glass-card rounded-xl p-5">
          <h3 className="font-semibold mb-4">Overall Stock Summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-3 text-muted-foreground font-medium">Category</th>
                  <th className="text-left py-3 px-3 text-muted-foreground font-medium">Shelf Size</th>
                  <th className="text-left py-3 px-3 text-muted-foreground font-medium">Color</th>
                  <th className="text-right py-3 px-3 text-muted-foreground font-medium">Quantity</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(overallStock.entries()).map(([category, sizeMap]) =>
                  Array.from(sizeMap.entries()).map(([size, colorMap]) =>
                    Array.from(colorMap.entries()).map(([color, qty], ci) => (
                      <tr key={`${category}-${size}-${color}`} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                        {ci === 0 && size === Array.from(sizeMap.keys())[0] && (
                          <td className="py-2 px-3 font-medium" rowSpan={Array.from(sizeMap.values()).reduce((s, m) => s + m.size, 0)}>{category}</td>
                        )}
                        {ci === 0 && <td className="py-2 px-3" rowSpan={colorMap.size}>{size === 'all' ? '-' : size}</td>}
                        <td className="py-2 px-3">{color}</td>
                        <td className="py-2 px-3 text-right font-mono">{qty}</td>
                      </tr>
                    ))
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Branches */}
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Branches ({branches.length})</h3>
            <button onClick={() => setShowAdd(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg gradient-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
              <Plus className="w-4 h-4" /> Add Branch
            </button>
          </div>

          {showAdd && (
            <div className="flex gap-2 mb-4">
              <input value={newBranchName} onChange={e => setNewBranchName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAdd()}
                placeholder="Branch name" className="flex-1 px-3 py-2 rounded-lg bg-muted/50 border border-border focus:border-primary outline-none text-sm text-foreground placeholder:text-muted-foreground" autoFocus />
              <button onClick={handleAdd} className="p-2 rounded-lg bg-success text-success-foreground"><Check className="w-4 h-4" /></button>
              <button onClick={() => setShowAdd(false)} className="p-2 rounded-lg bg-muted text-muted-foreground"><X className="w-4 h-4" /></button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {branches.map(branch => {
              const branchTotal = getBranchTotalStock(branch);
              const branchSales = getBranchTotalSales(branch);
              return (
                <motion.div key={branch.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="p-4 rounded-xl bg-muted/30 border border-border/50 hover:border-primary/30 transition-all group">
                  {editingId === branch.id ? (
                    <div className="flex gap-2">
                      <input value={editName} onChange={e => setEditName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleEdit(branch.id)}
                        className="flex-1 px-2 py-1 rounded bg-muted border border-border outline-none text-sm text-foreground" autoFocus />
                      <button onClick={() => handleEdit(branch.id)} className="text-success"><Check className="w-4 h-4" /></button>
                      <button onClick={() => setEditingId(null)} className="text-muted-foreground"><X className="w-4 h-4" /></button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium">{branch.name}</h4>
                        <p className="text-xs text-muted-foreground mt-1">Stock: {branchTotal} | Sales: {branchSales} | Dates: {branch.dateEntries.length}</p>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => { setEditingId(branch.id); setEditName(branch.name); }} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(branch.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                        <Link to={`/branch/${branch.id}`} className="p-1.5 rounded-lg hover:bg-primary/10 text-primary"><ArrowRight className="w-3.5 h-3.5" /></Link>
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
            {branches.length === 0 && (
              <p className="text-muted-foreground text-sm col-span-full text-center py-8">No branches yet. Add your first branch to get started.</p>
            )}
          </div>
        </div>

        {/* User Management */}
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2"><Users className="w-5 h-5 text-primary" /> Manage Users ({users.length})</h3>
            <button onClick={() => { setShowUserForm(true); setEditingUserId(null); setUserForm({ username: '', password: '', role: 'branch', branchId: '' }); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg gradient-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
              <Plus className="w-4 h-4" /> Add User
            </button>
          </div>

          {showUserForm && (
            <div className="p-4 rounded-xl bg-muted/30 border border-border/50 mb-4 space-y-3">
              <h4 className="font-medium text-sm">{editingUserId ? 'Edit User' : 'New User'}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground font-medium">Username</label>
                  <input value={userForm.username} onChange={e => setUserForm(p => ({ ...p, username: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm" placeholder="Username" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium">Password</label>
                  <input value={userForm.password} onChange={e => setUserForm(p => ({ ...p, password: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm" placeholder="Password" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium">Role</label>
                  <select value={userForm.role} onChange={e => setUserForm(p => ({ ...p, role: e.target.value as 'admin' | 'branch' }))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm">
                    <option value="admin">Admin</option>
                    <option value="branch">Branch</option>
                  </select>
                </div>
                {userForm.role === 'branch' && (
                  <div>
                    <label className="text-xs text-muted-foreground font-medium">Assign Branch</label>
                    <select value={userForm.branchId} onChange={e => setUserForm(p => ({ ...p, branchId: e.target.value }))}
                      className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm">
                      <option value="">Select branch</option>
                      {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <button onClick={handleSaveUser} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-success text-success-foreground text-sm font-medium">
                  <Check className="w-4 h-4" /> {editingUserId ? 'Update' : 'Create'}
                </button>
                <button onClick={() => { setShowUserForm(false); setEditingUserId(null); }} className="px-4 py-2 rounded-lg bg-muted text-muted-foreground text-sm font-medium">
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {users.map(user => (
              <div key={user.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border/50 group">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${user.role === 'admin' ? 'bg-primary/15 text-primary' : 'bg-accent/50 text-accent-foreground'}`}>
                    {user.role === 'admin' ? <Shield className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{user.username}</p>
                    <p className="text-xs text-muted-foreground">
                      {user.role === 'admin' ? 'Admin' : `Branch: ${branches.find(b => b.id === user.branchId)?.name || 'Unassigned'}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handleEditUser(user)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"><Pencil className="w-3.5 h-3.5" /></button>
                  <button onClick={() => handleDeleteUser(user.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
