import { useState, useEffect } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { CATEGORIES, StockItem, CategoryName, SalesEntry } from '@/lib/types';
import { motion } from 'framer-motion';
import { ArrowLeft, Save, Plus, Trash2, Pencil, Check, X, Calendar, ChevronRight } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { toast } from 'sonner';

export default function BranchPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { branches, updateDateStock, addSale, deleteSale, updateSale, addDateEntry, deleteDateEntry } = useData();
  const branch = branches.find(b => b.id === id);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [showAddDate, setShowAddDate] = useState(false);

  // Branch user access guard: can only view their own branch
  if (currentUser?.role === 'branch' && currentUser.branchId !== id) {
    return <Navigate to={`/branch/${currentUser.branchId}`} replace />;
  }

  if (!branch) {
    return (
      <AppLayout>
        <div className="text-center py-20">
          <p className="text-muted-foreground">Branch not found</p>
          <button onClick={() => navigate('/dashboard')} className="mt-4 text-primary underline">Go to Dashboard</button>
        </div>
      </AppLayout>
    );
  }

  const dateEntry = selectedDate ? branch.dateEntries.find(d => d.date === selectedDate) : null;

  const handleAddDate = () => {
    if (newDate) {
      addDateEntry(branch.id, newDate);
      setSelectedDate(newDate);
      setShowAddDate(false);
      toast.success('Date added');
    }
  };

  const handleDeleteDate = (date: string) => {
    if (confirm(`Delete all data for ${date}?`)) {
      deleteDateEntry(branch.id, date);
      if (selectedDate === date) setSelectedDate(null);
      toast.success('Date deleted');
    }
  };

  if (!selectedDate || !dateEntry) {
    // Show date list
    return (
      <AppLayout>
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate(currentUser?.role === 'admin' ? '/dashboard' : `/branch/${currentUser?.branchId}`)} className="p-2 rounded-lg hover:bg-muted transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-bold">{branch.name}</h1>
          </div>

          <div className="glass-card rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg flex items-center gap-2"><Calendar className="w-5 h-5 text-primary" /> Date Entries</h2>
              <button onClick={() => setShowAddDate(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg gradient-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
                <Plus className="w-4 h-4" /> Add Date
              </button>
            </div>

            {showAddDate && (
              <div className="flex gap-2 mb-4">
                <input type="date" value={newDate} onChange={e => setNewDate(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm" />
                <button onClick={handleAddDate} className="p-2 rounded-lg bg-success text-success-foreground"><Check className="w-4 h-4" /></button>
                <button onClick={() => setShowAddDate(false)} className="p-2 rounded-lg bg-muted text-muted-foreground"><X className="w-4 h-4" /></button>
              </div>
            )}

            <div className="space-y-2">
              {branch.dateEntries.length === 0 && (
                <p className="text-muted-foreground text-sm text-center py-8">No date entries yet. Add a date to start.</p>
              )}
              {branch.dateEntries.map(entry => {
                const stockTotal = entry.stock.reduce((s, i) => s + i.quantity, 0);
                return (
                  <motion.div key={entry.date} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="flex items-center justify-between p-4 rounded-xl bg-muted/30 border border-border/50 hover:border-primary/30 transition-all group cursor-pointer"
                    onClick={() => setSelectedDate(entry.date)}>
                    <div>
                      <h4 className="font-medium">{new Date(entry.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</h4>
                      <p className="text-xs text-muted-foreground mt-1">Stock: {stockTotal} | Sales: {entry.sales.length}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={e => { e.stopPropagation(); handleDeleteDate(entry.date); }} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive opacity-0 group-hover:opacity-100 transition-opacity">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  // Show date detail view
  return (
    <AppLayout>
      <DateDetailView
        branchId={branch.id}
        branchName={branch.name}
        dateEntry={dateEntry}
        onBack={() => setSelectedDate(null)}
        updateDateStock={updateDateStock}
        addSale={addSale}
        updateSale={updateSale}
        deleteSale={deleteSale}
      />
    </AppLayout>
  );
}

// Separated date detail into its own component for clarity
function DateDetailView({
  branchId, branchName, dateEntry, onBack, updateDateStock, addSale, updateSale, deleteSale
}: {
  branchId: string;
  branchName: string;
  dateEntry: { date: string; stock: StockItem[]; sales: SalesEntry[] };
  onBack: () => void;
  updateDateStock: (branchId: string, date: string, stock: StockItem[]) => void;
  addSale: (branchId: string, date: string, sale: Omit<SalesEntry, 'id' | 'branchId' | 'collection'>) => void;
  updateSale: (branchId: string, date: string, saleId: string, updates: Partial<SalesEntry>) => void;
  deleteSale: (branchId: string, date: string, saleId: string) => void;
}) {
  const [localStock, setLocalStock] = useState<StockItem[]>(dateEntry.stock);

  // Deduplicate and ensure all category×size×color combos exist
  useEffect(() => {
    setLocalStock(prev => {
      // First deduplicate by composite key
      const map = new Map<string, StockItem>();
      for (const item of prev) {
        const key = `${item.category}|${item.shelfSize || ''}|${item.color}`;
        const existing = map.get(key);
        if (existing) {
          existing.quantity += item.quantity;
        } else {
          map.set(key, { ...item });
        }
      }

      // Ensure all size×color combos exist for each category
      let added = false;
      for (const [catName, config] of Object.entries(CATEGORIES)) {
        const catItems = Array.from(map.values()).filter(s => s.category === catName);
        const sizes = [...new Set(catItems.map(s => s.shelfSize || '').filter(Boolean))];
        for (const size of sizes) {
          for (const color of config.colors) {
            const key = `${catName}|${size}|${color}`;
            if (!map.has(key)) {
              map.set(key, { id: crypto.randomUUID(), category: catName, shelfSize: size, color, quantity: 0 });
              added = true;
            }
          }
        }
      }

      const deduped = Array.from(map.values());
      // Only update if something changed
      if (deduped.length !== prev.length || added) return deduped;
      return prev;
    });
  }, [localStock.length]);

  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const [editSaleData, setEditSaleData] = useState<Partial<SalesEntry>>({});
  const [saleForm, setSaleForm] = useState({
    date: dateEntry.date,
    customerNumber: '',
    driverName: '',
    product: 'JUMBO' as string,
    color: '',
    shelfSize: '',
    quantity: 0,
    price: 0,
    driverCharge: 0,
  });

  const handleStockChange = (stockId: string, qty: number) => {
    setLocalStock(prev => prev.map(item => item.id === stockId ? { ...item, quantity: Math.max(0, qty) } : item));
  };

  const saveStock = () => {
    updateDateStock(branchId, dateEntry.date, localStock);
    toast.success('Stock saved');
  };

  const handleAddShelfSizeRow = (catName: string, colors: readonly string[]) => {
    const newSize = prompt('Enter new shelf size (e.g. 1, 6, etc.):');
    if (!newSize || !newSize.trim()) return;
    const size = newSize.trim();
    // Check if this size already exists for this category
    const exists = localStock.some(s => s.category === catName && s.shelfSize === size);
    if (exists) { alert(`Size "${size}" already exists for ${catName}`); return; }
    const newItems: StockItem[] = colors.map(color => ({
      id: crypto.randomUUID(), category: catName, shelfSize: size, color, quantity: 0
    }));
    setLocalStock(prev => [...prev, ...newItems]);
  };

  const handleDeleteShelfSizeRow = (catName: string, size: string) => {
    if (!confirm(`Delete all entries for size "${size}" in ${catName}?`)) return;
    setLocalStock(prev => prev.filter(s => !(s.category === catName && s.shelfSize === size)));
  };

  const handleSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleForm.color || !saleForm.shelfSize || saleForm.quantity <= 0) {
      toast.error('Please fill all fields (Product, Color, Size, Quantity)');
      return;
    }
    // Check available stock
    const availableItem = localStock.find(s => s.category === saleForm.product && s.color === saleForm.color && (s.shelfSize || '') === saleForm.shelfSize);
    const available = availableItem?.quantity || 0;
    if (saleForm.quantity > available) {
      toast.error(`Insufficient stock! Only ${available} available.`);
      return;
    }
    addSale(branchId, dateEntry.date, saleForm);
    toast.success('Sale added');
    setSaleForm(prev => ({ ...prev, customerNumber: '', driverName: '', color: '', shelfSize: '', quantity: 0, price: 0, driverCharge: 0 }));
    // refresh local stock from context
    setTimeout(() => {
      setLocalStock(dateEntry.stock);
    }, 100);
  };

  const handleEditSale = (sale: SalesEntry) => {
    setEditingSaleId(sale.id);
    setEditSaleData({ ...sale });
  };

  const handleSaveSaleEdit = () => {
    if (editingSaleId && editSaleData) {
      updateSale(branchId, dateEntry.date, editingSaleId, editSaleData);
      setEditingSaleId(null);
      setEditSaleData({});
      toast.success('Sale updated');
    }
  };

  const handleDeleteSale = (saleId: string) => {
    if (confirm('Delete this sale? Stock will be restored.')) {
      deleteSale(branchId, dateEntry.date, saleId);
      toast.success('Sale deleted');
    }
  };

  const getColorsForProduct = (product: string) => {
    const cat = CATEGORIES[product as CategoryName];
    return cat ? [...cat.colors] : [];
  };

  const getSizesForProduct = (product: string) => {
    const cat = CATEGORIES[product as CategoryName];
    if (!cat) return [] as string[];
    const sizes: string[] = [...cat.shelfSizes];
    // Also include any custom sizes from stock
    const customSizes = localStock.filter(s => s.category === product).map(s => s.shelfSize || '').filter(Boolean);
    for (const s of customSizes) {
      if (!sizes.includes(s)) sizes.push(s);
    }
    sizes.sort((a, b) => Number(b) - Number(a));
    return sizes;
  };

  const getAvailableStock = () => {
    if (!saleForm.product || !saleForm.color || !saleForm.shelfSize) return null;
    const item = localStock.find(s => s.category === saleForm.product && s.color === saleForm.color && (s.shelfSize || '') === saleForm.shelfSize);
    return item?.quantity || 0;
  };

  const categoryTotal = (cat: string) => localStock.filter(s => s.category === cat).reduce((sum, s) => sum + s.quantity, 0);

  const dateLabel = new Date(dateEntry.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="p-2 rounded-lg hover:bg-muted transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold">{branchName}</h1>
          <p className="text-sm text-muted-foreground">{dateLabel}</p>
        </div>
      </div>

      {/* STOCK TABLE */}
      <div className="glass-card rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-lg">Stock Management</h2>
          <button onClick={saveStock} className="flex items-center gap-1.5 px-4 py-2 rounded-lg gradient-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
            <Save className="w-4 h-4" /> Save Stock
          </button>
        </div>

        {Object.entries(CATEGORIES).map(([catName, config]) => {
          const catItems = localStock.filter(s => s.category === catName);
          const colors = config.colors;
          // Get unique shelf sizes for this category from data
          const shelfSizes = [...new Set(catItems.map(s => s.shelfSize || '').filter(Boolean))];
          // Sort sizes descending numerically
          shelfSizes.sort((a, b) => Number(b) - Number(a));

          // Helper to find item
          const findItem = (size: string, color: string) =>
            catItems.find(s => s.shelfSize === size && s.color === color);

          // Row total
          const rowTotal = (size: string) => colors.reduce((sum, color) => {
            const item = findItem(size, color);
            return sum + (item?.quantity || 0);
          }, 0);

          // Column total
          const colTotal = (color: string) => shelfSizes.reduce((sum, size) => {
            const item = findItem(size, color);
            return sum + (item?.quantity || 0);
          }, 0);

          return (
            <div key={catName} className="mb-8">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-primary">{catName}</h3>
                <span className="text-sm text-muted-foreground font-mono">Total: {categoryTotal(catName)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-3 text-muted-foreground font-medium">Shelf Size</th>
                      {colors.map(color => (
                        <th key={color} className="text-center py-2 px-3 text-muted-foreground font-medium whitespace-nowrap">{color}</th>
                      ))}
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">Total</th>
                      <th className="w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shelfSizes.map(size => (
                      <tr key={size} className="border-b border-border/30 hover:bg-muted/20">
                        <td className="py-2 px-3 font-medium">{size}</td>
                        {colors.map(color => {
                          const item = findItem(size, color);
                          const itemId = item?.id;
                          return (
                            <td key={color} className="py-2 px-3 text-center">
                              <input type="number" min="0" value={item?.quantity || 0}
                                onChange={e => {
                                  const qty = parseInt(e.target.value) || 0;
                                  if (itemId) {
                                    handleStockChange(itemId, qty);
                                  }
                                }}
                                className="w-16 px-2 py-1 rounded-lg bg-muted/50 border border-border text-center outline-none focus:border-primary text-foreground font-mono text-sm" />
                            </td>
                          );
                        })}
                        <td className="py-2 px-3 text-center font-mono font-medium">{rowTotal(size)}</td>
                        <td className="py-2 px-3">
                          <button onClick={() => handleDeleteShelfSizeRow(catName, size)} className="p-1 rounded hover:bg-destructive/10 text-destructive">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {/* Grand Total Row */}
                    <tr className="border-t-2 border-border bg-muted/30">
                      <td className="py-2 px-3 font-semibold">Grand Total</td>
                      {colors.map(color => (
                        <td key={color} className="py-2 px-3 text-center font-mono font-semibold">{colTotal(color)}</td>
                      ))}
                      <td className="py-2 px-3 text-center font-mono font-bold">{categoryTotal(catName)}</td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <button onClick={() => handleAddShelfSizeRow(catName, colors)}
                className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-foreground text-sm font-medium hover:bg-muted/80 transition-colors">
                <Plus className="w-4 h-4" /> Add Row
              </button>
            </div>
          );
        })}
      </div>

      {/* SALES ENTRY */}
      <div className="glass-card rounded-xl p-5">
        <h2 className="font-semibold text-lg mb-4">Add Sale</h2>
        <form onSubmit={handleSale} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="text-xs text-muted-foreground font-medium">Customer Number</label>
            <input type="text" value={saleForm.customerNumber} onChange={e => setSaleForm(p => ({ ...p, customerNumber: e.target.value }))}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm" placeholder="Customer #" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium">Driver Name</label>
            <input type="text" value={saleForm.driverName} onChange={e => setSaleForm(p => ({ ...p, driverName: e.target.value }))}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm" placeholder="Driver name" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium">Product</label>
            <select value={saleForm.product} onChange={e => setSaleForm(p => ({ ...p, product: e.target.value, color: '', shelfSize: '' }))}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm">
              {Object.keys(CATEGORIES).map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium">Color</label>
            <select value={saleForm.color} onChange={e => setSaleForm(p => ({ ...p, color: e.target.value }))}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm">
              <option value="">Select color</option>
              {getColorsForProduct(saleForm.product).map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium">Size</label>
            <select value={saleForm.shelfSize} onChange={e => setSaleForm(p => ({ ...p, shelfSize: e.target.value }))}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm">
              <option value="">Select size</option>
              {getSizesForProduct(saleForm.product).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium">Quantity</label>
            <input type="number" min="0" value={saleForm.quantity || ''} onChange={e => setSaleForm(p => ({ ...p, quantity: parseInt(e.target.value) || 0 }))}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium">Price (₹)</label>
            <input type="number" min="0" value={saleForm.price || ''} onChange={e => setSaleForm(p => ({ ...p, price: parseFloat(e.target.value) || 0 }))}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground font-medium">Driver Charge (₹)</label>
            <input type="number" min="0" value={saleForm.driverCharge || ''} onChange={e => setSaleForm(p => ({ ...p, driverCharge: parseFloat(e.target.value) || 0 }))}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm" />
          </div>
          <div className="flex items-end">
            <div className="w-full">
              <p className="text-xs text-muted-foreground mb-1">Collection: <span className="font-semibold text-foreground font-mono">₹{(saleForm.price - saleForm.driverCharge).toLocaleString()}</span></p>
              {getAvailableStock() !== null && (
                <p className={`text-xs mb-1 font-mono ${getAvailableStock()! > 0 ? 'text-success' : 'text-destructive'}`}>
                  Available: {getAvailableStock()}
                </p>
              )}
              <button type="submit" className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg gradient-accent text-accent-foreground text-sm font-medium hover:opacity-90 transition-opacity">
                <Plus className="w-4 h-4" /> Add Sale
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Sales History */}
      {dateEntry.sales.length > 0 && (
        <div className="glass-card rounded-xl p-5">
          <h2 className="font-semibold text-lg mb-4">Sales History ({dateEntry.sales.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {['Customer', 'Driver', 'Product', 'Color', 'Size', 'Qty', 'Price', 'DC', 'Collection', 'Actions'].map(h => (
                    <th key={h} className="text-left py-2 px-2 text-muted-foreground font-medium whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...dateEntry.sales].reverse().map(sale => (
                  <tr key={sale.id} className="border-b border-border/30 hover:bg-muted/20">
                    {editingSaleId === sale.id ? (
                      <>
                        <td className="py-2 px-2"><input type="text" value={editSaleData.customerNumber || ''} onChange={e => setEditSaleData(p => ({ ...p, customerNumber: e.target.value }))} className="w-full px-1 py-0.5 rounded bg-muted/50 border border-border text-sm text-foreground" /></td>
                        <td className="py-2 px-2"><input type="text" value={editSaleData.driverName || ''} onChange={e => setEditSaleData(p => ({ ...p, driverName: e.target.value }))} className="w-full px-1 py-0.5 rounded bg-muted/50 border border-border text-sm text-foreground" /></td>
                        <td className="py-2 px-2">{sale.product}</td>
                        <td className="py-2 px-2">{sale.color}</td>
                        <td className="py-2 px-2">{sale.shelfSize || '-'}</td>
                        <td className="py-2 px-2"><input type="number" value={editSaleData.quantity || 0} onChange={e => setEditSaleData(p => ({ ...p, quantity: parseInt(e.target.value) || 0 }))} className="w-16 px-1 py-0.5 rounded bg-muted/50 border border-border text-sm font-mono text-foreground" /></td>
                        <td className="py-2 px-2"><input type="number" value={editSaleData.price || 0} onChange={e => setEditSaleData(p => ({ ...p, price: parseFloat(e.target.value) || 0 }))} className="w-20 px-1 py-0.5 rounded bg-muted/50 border border-border text-sm font-mono text-foreground" /></td>
                        <td className="py-2 px-2"><input type="number" value={editSaleData.driverCharge || 0} onChange={e => setEditSaleData(p => ({ ...p, driverCharge: parseFloat(e.target.value) || 0 }))} className="w-20 px-1 py-0.5 rounded bg-muted/50 border border-border text-sm font-mono text-foreground" /></td>
                        <td className="py-2 px-2 font-mono">₹{((editSaleData.price || 0) - (editSaleData.driverCharge || 0)).toLocaleString()}</td>
                        <td className="py-2 px-2">
                          <div className="flex gap-1">
                            <button onClick={handleSaveSaleEdit} className="p-1 rounded text-success hover:bg-success/10"><Check className="w-3.5 h-3.5" /></button>
                            <button onClick={() => setEditingSaleId(null)} className="p-1 rounded text-muted-foreground hover:bg-muted"><X className="w-3.5 h-3.5" /></button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-2 px-2">{sale.customerNumber}</td>
                        <td className="py-2 px-2">{sale.driverName}</td>
                        <td className="py-2 px-2">{sale.product}</td>
                        <td className="py-2 px-2">{sale.color}</td>
                        <td className="py-2 px-2">{sale.shelfSize || '-'}</td>
                        <td className="py-2 px-2 font-mono">{sale.quantity}</td>
                        <td className="py-2 px-2 font-mono">₹{sale.price}</td>
                        <td className="py-2 px-2 font-mono">₹{sale.driverCharge}</td>
                        <td className="py-2 px-2 font-mono font-semibold">₹{sale.collection}</td>
                        <td className="py-2 px-2">
                          <div className="flex gap-1">
                            <button onClick={() => handleEditSale(sale)} className="p-1 rounded text-primary hover:bg-primary/10"><Pencil className="w-3.5 h-3.5" /></button>
                            <button onClick={() => handleDeleteSale(sale.id)} className="p-1 rounded text-destructive hover:bg-destructive/10"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 pt-4 border-t border-border flex gap-6 text-sm">
            <p>Total Qty: <span className="font-semibold font-mono">{dateEntry.sales.reduce((s, sale) => s + sale.quantity, 0)}</span></p>
            <p>Total Collection: <span className="font-semibold font-mono">₹{dateEntry.sales.reduce((s, sale) => s + sale.collection, 0).toLocaleString()}</span></p>
            <p>Total DC: <span className="font-semibold font-mono">₹{dateEntry.sales.reduce((s, sale) => s + sale.driverCharge, 0).toLocaleString()}</span></p>
          </div>
        </div>
      )}
    </div>
  );
}
