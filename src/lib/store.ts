import { Branch, SalesEntry, StockItem, DateEntry, createDefaultStock } from './types';
import { db, PRODUCTS_PATH } from './firebase';
import { ref, set } from 'firebase/database';

function deduplicateStock(stock: StockItem[]): StockItem[] {
  const map = new Map<string, StockItem>();
  for (const item of stock) {
    const key = `${item.category}|${item.shelfSize || ''}|${item.color}`;
    const existing = map.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      map.set(key, { ...item });
    }
  }
  return Array.from(map.values());
}

const STORAGE_KEY = 'dynamic_app_data';

// Local cache — updated by the real-time listener in DataContext
let cachedBranches: Branch[] = [];
let initialized = false;

function migrateFromLocalStorage(): Branch[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!Array.isArray(data) || data.length === 0) return null;
    const migrated = data.map((b: any) => {
      if (!b || !b.id || !b.name) return null;
      if (Array.isArray(b.dateEntries)) return b as Branch;
      const dateEntries: DateEntry[] = [];
      const today = new Date().toISOString().split('T')[0];
      const oldStock = Array.isArray(b.stock) ? b.stock : [];
      const oldSales = Array.isArray(b.sales) ? b.sales : [];
      const stockWithIds = oldStock.map((s: any) => ({ ...s, id: s.id || crypto.randomUUID() }));
      if (stockWithIds.length > 0 || oldSales.length > 0) {
        dateEntries.push({ date: today, stock: stockWithIds, sales: oldSales });
      }
      return { id: b.id, name: b.name, dateEntries } as Branch;
    }).filter(Boolean) as Branch[];
    return migrated.length > 0 ? migrated : null;
  } catch {
    return null;
  }
}

function sanitizeBranches(data: any): Branch[] {
  if (!Array.isArray(data)) return [];
  return data.map((b: any) => {
    if (!b || !b.id || !b.name) return null;
    const dateEntries = Array.isArray(b.dateEntries) ? b.dateEntries.map((d: any) => ({
      date: d.date || '',
      stock: deduplicateStock(Array.isArray(d.stock) ? d.stock : []),
      sales: Array.isArray(d.sales) ? d.sales : [],
    })) : [];
    // Migration: add shelfSize to PREMIUM/DOUBLE DECKOR items missing it
    for (const entry of dateEntries) {
      for (const item of entry.stock) {
        if ((item.category === 'PREMIUM' || item.category === 'DOUBLE DECKOR') && !item.shelfSize) {
          item.shelfSize = '5';
        }
      }
    }
    return { id: b.id, name: b.name, dateEntries } as Branch;
  }).filter(Boolean) as Branch[];
}

function saveToFirebase(branches: Branch[]) {
  set(ref(db, PRODUCTS_PATH), branches).catch(err => console.error('Firebase write failed:', err));
}

/** Called by DataContext when it gets initial Firebase data */
export function initCache(data: any): Branch[] {
  const branches = sanitizeBranches(data);
  if (branches.length === 0 && !initialized) {
    // Try migrating from localStorage
    const migrated = migrateFromLocalStorage();
    if (migrated) {
      cachedBranches = migrated;
      saveToFirebase(migrated);
      localStorage.removeItem(STORAGE_KEY);
      initialized = true;
      return migrated;
    }
  }
  cachedBranches = branches;
  initialized = true;
  return branches;
}

/** Called by DataContext on real-time updates */
export function updateCache(data: any): Branch[] {
  cachedBranches = sanitizeBranches(data);
  return cachedBranches;
}

export function getBranches(): Branch[] {
  return cachedBranches;
}

export function saveBranches(branches: Branch[]) {
  cachedBranches = branches;
  saveToFirebase(branches);
}

export function addBranch(name: string): Branch[] {
  const branches = [...cachedBranches];
  branches.push({ id: crypto.randomUUID(), name, dateEntries: [] });
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function updateBranch(id: string, updates: Partial<Branch>): Branch[] {
  const branches = [...cachedBranches];
  const idx = branches.findIndex(b => b.id === id);
  if (idx !== -1) {
    branches[idx] = { ...branches[idx], ...updates };
  }
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function deleteBranch(id: string): Branch[] {
  const branches = cachedBranches.filter(b => b.id !== id);
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function addDateEntry(branchId: string, date: string): Branch[] {
  const branches = structuredClone(cachedBranches);
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return branches;
  if (!branch.dateEntries.find(d => d.date === date)) {
    // Find most recent previous date entry for opening stock carry-forward
    const previousEntries = branch.dateEntries
      .filter(d => d.date < date)
      .sort((a, b) => b.date.localeCompare(a.date));
    const previousEntry = previousEntries[0];
    const newStock = deduplicateStock(previousEntry
      ? structuredClone(previousEntry.stock)
      : createDefaultStock());
    branch.dateEntries.push({ date, stock: newStock, sales: [] });
    branch.dateEntries.sort((a, b) => b.date.localeCompare(a.date));
  }
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function deleteDateEntry(branchId: string, date: string): Branch[] {
  const branches = structuredClone(cachedBranches);
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return branches;
  branch.dateEntries = branch.dateEntries.filter(d => d.date !== date);
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function updateStockItem(branchId: string, date: string, stockId: string, updates: Partial<StockItem>): Branch[] {
  const branches = structuredClone(cachedBranches);
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return branches;
  const entry = branch.dateEntries.find(d => d.date === date);
  if (!entry) return branches;
  const idx = entry.stock.findIndex(s => s.id === stockId);
  if (idx !== -1) entry.stock[idx] = { ...entry.stock[idx], ...updates };
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function addStockItem(branchId: string, date: string, item: Omit<StockItem, 'id'>): Branch[] {
  const branches = structuredClone(cachedBranches);
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return branches;
  const entry = branch.dateEntries.find(d => d.date === date);
  if (!entry) return branches;
  const existing = entry.stock.find(s => s.category === item.category && (s.shelfSize || '') === (item.shelfSize || '') && s.color === item.color);
  if (existing) {
    existing.quantity += item.quantity;
  } else {
    entry.stock.push({ ...item, id: crypto.randomUUID() });
  }
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function deleteStockItem(branchId: string, date: string, stockId: string): Branch[] {
  const branches = structuredClone(cachedBranches);
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return branches;
  const entry = branch.dateEntries.find(d => d.date === date);
  if (!entry) return branches;
  entry.stock = entry.stock.filter(s => s.id !== stockId);
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function updateDateStock(branchId: string, date: string, stock: StockItem[]): Branch[] {
  const branches = structuredClone(cachedBranches);
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return branches;
  const entry = branch.dateEntries.find(d => d.date === date);
  if (!entry) return branches;
  entry.stock = stock;
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function addSale(branchId: string, date: string, sale: Omit<SalesEntry, 'id' | 'branchId' | 'collection'>): Branch[] {
  const branches = structuredClone(cachedBranches);
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return branches;
  const entry = branch.dateEntries.find(d => d.date === date);
  if (!entry) return branches;
  const newSale: SalesEntry = {
    ...sale,
    id: crypto.randomUUID(),
    branchId,
    collection: sale.price - sale.driverCharge,
  };
  entry.sales.push(newSale);
  const stockItem = entry.stock.find(s => s.category === sale.product && s.color === sale.color && (s.shelfSize || '') === (sale.shelfSize || ''));
  if (stockItem) stockItem.quantity = Math.max(0, stockItem.quantity - sale.quantity);
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function updateSale(branchId: string, date: string, saleId: string, updates: Partial<SalesEntry>): Branch[] {
  const branches = structuredClone(cachedBranches);
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return branches;
  const entry = branch.dateEntries.find(d => d.date === date);
  if (!entry) return branches;
  const saleIdx = entry.sales.findIndex(s => s.id === saleId);
  if (saleIdx === -1) return branches;
  const oldSale = entry.sales[saleIdx];
  const oldStockItem = entry.stock.find(s => s.category === oldSale.product && s.color === oldSale.color && (s.shelfSize || '') === (oldSale.shelfSize || ''));
  if (oldStockItem) oldStockItem.quantity += oldSale.quantity;
  const updatedSale = { ...oldSale, ...updates };
  updatedSale.collection = updatedSale.price - updatedSale.driverCharge;
  entry.sales[saleIdx] = updatedSale;
  const newStockItem = entry.stock.find(s => s.category === updatedSale.product && s.color === updatedSale.color && (s.shelfSize || '') === (updatedSale.shelfSize || ''));
  if (newStockItem) newStockItem.quantity = Math.max(0, newStockItem.quantity - updatedSale.quantity);
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

export function deleteSale(branchId: string, date: string, saleId: string): Branch[] {
  const branches = structuredClone(cachedBranches);
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return branches;
  const entry = branch.dateEntries.find(d => d.date === date);
  if (!entry) return branches;
  const sale = entry.sales.find(s => s.id === saleId);
  if (!sale) return branches;
  const stockItem = entry.stock.find(s => s.category === sale.product && s.color === sale.color && (s.shelfSize || '') === (sale.shelfSize || ''));
  if (stockItem) stockItem.quantity += sale.quantity;
  entry.sales = entry.sales.filter(s => s.id !== saleId);
  cachedBranches = branches;
  saveToFirebase(branches);
  return branches;
}

// Aggregation helpers
export function getAllSales(branches: Branch[]): (SalesEntry & { branchName: string })[] {
  const sales: (SalesEntry & { branchName: string })[] = [];
  for (const branch of branches) {
    for (const entry of branch.dateEntries) {
      for (const sale of entry.sales) {
        sales.push({ ...sale, branchName: branch.name });
      }
    }
  }
  return sales;
}

export function getOverallStock(branches: Branch[]): Map<string, Map<string, Map<string, number>>> {
  const result = new Map<string, Map<string, Map<string, number>>>();
  for (const branch of branches) {
    for (const entry of branch.dateEntries) {
      for (const item of entry.stock) {
        if (!result.has(item.category)) result.set(item.category, new Map());
        const catMap = result.get(item.category)!;
        const key = item.shelfSize || 'all';
        if (!catMap.has(key)) catMap.set(key, new Map());
        const sizeMap = catMap.get(key)!;
        sizeMap.set(item.color, (sizeMap.get(item.color) || 0) + item.quantity);
      }
    }
  }
  return result;
}

export function getBranchTotalStock(branch: Branch): number {
  let total = 0;
  for (const entry of branch.dateEntries) {
    for (const item of entry.stock) total += item.quantity;
  }
  return total;
}

export function getBranchTotalSales(branch: Branch): number {
  let total = 0;
  for (const entry of branch.dateEntries) total += entry.sales.length;
  return total;
}
