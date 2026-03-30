import { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import { Branch, SalesEntry, StockItem } from '@/lib/types';
import * as store from '@/lib/store';
import { db, PRODUCTS_PATH } from '@/lib/firebase';
import { ref, onValue } from 'firebase/database';

interface DataContextType {
  branches: Branch[];
  addBranch: (name: string) => void;
  updateBranchName: (id: string, name: string) => void;
  removeBranch: (id: string) => void;
  addDateEntry: (branchId: string, date: string) => void;
  deleteDateEntry: (branchId: string, date: string) => void;
  updateDateStock: (branchId: string, date: string, stock: StockItem[]) => void;
  addStockItem: (branchId: string, date: string, item: Omit<StockItem, 'id'>) => void;
  updateStockItem: (branchId: string, date: string, stockId: string, updates: Partial<StockItem>) => void;
  deleteStockItem: (branchId: string, date: string, stockId: string) => void;
  addSale: (branchId: string, date: string, sale: Omit<SalesEntry, 'id' | 'branchId' | 'collection'>) => void;
  updateSale: (branchId: string, date: string, saleId: string, updates: Partial<SalesEntry>) => void;
  deleteSale: (branchId: string, date: string, saleId: string) => void;
  refresh: () => void;
}

const DataContext = createContext<DataContextType | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const initializedRef = useRef(false);

  // Real-time Firebase listener
  useEffect(() => {
    const productsRef = ref(db, PRODUCTS_PATH);
    const unsubscribe = onValue(productsRef, (snapshot) => {
      const data = snapshot.val();
      let result: Branch[];
      if (!initializedRef.current) {
        result = store.initCache(data);
        initializedRef.current = true;
      } else {
        result = store.updateCache(data);
      }
      setBranches(result);
    }, (error) => {
      console.error('Firebase read failed:', error);
    });

    return () => unsubscribe();
  }, []);

  const refresh = useCallback(() => setBranches(store.getBranches()), []);

  const addBranch = useCallback((name: string) => setBranches(store.addBranch(name)), []);
  const updateBranchName = useCallback((id: string, name: string) => setBranches(store.updateBranch(id, { name })), []);
  const removeBranch = useCallback((id: string) => setBranches(store.deleteBranch(id)), []);

  const addDateEntry = useCallback((branchId: string, date: string) => setBranches(store.addDateEntry(branchId, date)), []);
  const deleteDateEntry = useCallback((branchId: string, date: string) => setBranches(store.deleteDateEntry(branchId, date)), []);

  const updateDateStock = useCallback((branchId: string, date: string, stock: StockItem[]) => setBranches(store.updateDateStock(branchId, date, stock)), []);
  const addStockItemFn = useCallback((branchId: string, date: string, item: Omit<StockItem, 'id'>) => setBranches(store.addStockItem(branchId, date, item)), []);
  const updateStockItemFn = useCallback((branchId: string, date: string, stockId: string, updates: Partial<StockItem>) => setBranches(store.updateStockItem(branchId, date, stockId, updates)), []);
  const deleteStockItemFn = useCallback((branchId: string, date: string, stockId: string) => setBranches(store.deleteStockItem(branchId, date, stockId)), []);

  const addSaleFn = useCallback((branchId: string, date: string, sale: Omit<SalesEntry, 'id' | 'branchId' | 'collection'>) => setBranches(store.addSale(branchId, date, sale)), []);
  const updateSaleFn = useCallback((branchId: string, date: string, saleId: string, updates: Partial<SalesEntry>) => setBranches(store.updateSale(branchId, date, saleId, updates)), []);
  const deleteSaleFn = useCallback((branchId: string, date: string, saleId: string) => setBranches(store.deleteSale(branchId, date, saleId)), []);

  return (
    <DataContext.Provider
      value={{
        branches,
        addBranch,
        updateBranchName,
        removeBranch,
        addDateEntry,
        deleteDateEntry,
        updateDateStock,
        addStockItem: addStockItemFn,
        updateStockItem: updateStockItemFn,
        deleteStockItem: deleteStockItemFn,
        addSale: addSaleFn,
        updateSale: updateSaleFn,
        deleteSale: deleteSaleFn,
        refresh,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('useData must be used within a DataProvider');
  }
  return ctx;
}
