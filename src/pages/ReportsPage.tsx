import { useState, useMemo } from 'react';
import { useData } from '@/contexts/DataContext';
import { CATEGORIES } from '@/lib/types';
import { getAllSales } from '@/lib/store';
import AppLayout from '@/components/AppLayout';
import { Download, Filter } from 'lucide-react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

export default function ReportsPage() {
  const { branches } = useData();
  const [reportType, setReportType] = useState<'sales' | 'stock' | 'driver'>('sales');
  const [dateFilter, setDateFilter] = useState<'all' | 'daily' | 'weekly' | 'monthly'>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [productFilter, setProductFilter] = useState<string>('all');

  const allSales = useMemo(() => getAllSales(branches), [branches]);

  const filteredSales = useMemo(() => {
    let sales = [...allSales];
    if (branchFilter !== 'all') sales = sales.filter(s => s.branchId === branchFilter);
    if (productFilter !== 'all') sales = sales.filter(s => s.product === productFilter);
    if (dateFilter !== 'all') {
      const now = new Date();
      const cutoff = new Date();
      if (dateFilter === 'daily') cutoff.setDate(now.getDate() - 1);
      else if (dateFilter === 'weekly') cutoff.setDate(now.getDate() - 7);
      else if (dateFilter === 'monthly') cutoff.setMonth(now.getMonth() - 1);
      sales = sales.filter(s => new Date(s.date) >= cutoff);
    }
    return sales;
  }, [allSales, branchFilter, productFilter, dateFilter]);

  const totalQtySold = filteredSales.reduce((s, sale) => s + sale.quantity, 0);
  const totalCollection = filteredSales.reduce((s, sale) => s + sale.collection, 0);
  const totalDriverCharges = filteredSales.reduce((s, sale) => s + sale.driverCharge, 0);

  const stockData = useMemo(() => {
    const data: { branch: string; category: string; shelfSize: string; color: string; quantity: number }[] = [];
    branches.filter(b => branchFilter === 'all' || b.id === branchFilter).forEach(b => {
      b.dateEntries.forEach(entry => {
        entry.stock.filter(s => productFilter === 'all' || s.category === productFilter).filter(s => s.quantity > 0).forEach(s => {
          data.push({ branch: b.name, category: s.category, shelfSize: s.shelfSize || '-', color: s.color, quantity: s.quantity });
        });
      });
    });
    return data;
  }, [branches, branchFilter, productFilter]);

  const downloadPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('DYNAMIC - ' + reportType.charAt(0).toUpperCase() + reportType.slice(1) + ' Report', 14, 22);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 30);

    if (reportType === 'sales') {
      doc.setFontSize(10);
      doc.text(`Total Qty Sold: ${totalQtySold} | Total Collection: ₹${totalCollection.toLocaleString()} | Total DC: ₹${totalDriverCharges.toLocaleString()}`, 14, 36);
      doc.autoTable({
        startY: 42,
        head: [['Date', 'Branch', 'Customer', 'Driver', 'Product', 'Color', 'Qty', 'Price', 'DC', 'Collection']],
        body: filteredSales.map(s => [s.date, s.branchName, s.customerNumber, s.driverName, s.product, s.color, s.quantity, `₹${s.price}`, `₹${s.driverCharge}`, `₹${s.collection}`]),
        styles: { fontSize: 7 },
        headStyles: { fillColor: [59, 130, 246] },
      });
    } else if (reportType === 'stock') {
      doc.autoTable({
        startY: 36,
        head: [['Branch', 'Category', 'Shelf Size', 'Color', 'Quantity']],
        body: stockData.map(s => [s.branch, s.category, s.shelfSize, s.color, s.quantity.toString()]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [16, 185, 129] },
      });
    } else {
      const driverData = new Map<string, { trips: number; charges: number; collection: number }>();
      filteredSales.forEach(s => {
        const d = driverData.get(s.driverName) || { trips: 0, charges: 0, collection: 0 };
        d.trips++;
        d.charges += s.driverCharge;
        d.collection += s.collection;
        driverData.set(s.driverName, d);
      });
      doc.autoTable({
        startY: 36,
        head: [['Driver Name', 'Total Trips', 'Total Charges', 'Total Collection']],
        body: Array.from(driverData.entries()).map(([name, d]) => [name, d.trips, `₹${d.charges}`, `₹${d.collection}`]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [245, 158, 11] },
      });
    }

    doc.save(`dynamic_${reportType}_report.pdf`);
  };

  return (
    <AppLayout title="Reports">
      <div className="space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-card rounded-xl p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase">Total Qty Sold</p>
            <p className="text-2xl font-bold mt-1 font-mono">{totalQtySold}</p>
          </div>
          <div className="glass-card rounded-xl p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase">Total Collection</p>
            <p className="text-2xl font-bold mt-1 font-mono">₹{totalCollection.toLocaleString()}</p>
          </div>
          <div className="glass-card rounded-xl p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase">Driver Charges</p>
            <p className="text-2xl font-bold mt-1 font-mono">₹{totalDriverCharges.toLocaleString()}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold">Filters</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-xs text-muted-foreground font-medium">Report Type</label>
              <select value={reportType} onChange={e => setReportType(e.target.value as any)}
                className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm">
                <option value="sales">Sales Report</option>
                <option value="stock">Stock Report</option>
                <option value="driver">Driver Charge Report</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground font-medium">Date Range</label>
              <select value={dateFilter} onChange={e => setDateFilter(e.target.value as any)}
                className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm">
                <option value="all">All Time</option>
                <option value="daily">Today</option>
                <option value="weekly">Last 7 Days</option>
                <option value="monthly">Last 30 Days</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground font-medium">Branch</label>
              <select value={branchFilter} onChange={e => setBranchFilter(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm">
                <option value="all">All Branches</option>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground font-medium">Product</label>
              <select value={productFilter} onChange={e => setProductFilter(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary text-foreground text-sm">
                <option value="all">All Products</option>
                {Object.keys(CATEGORIES).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Download */}
        <div className="flex justify-end">
          <button onClick={downloadPDF} className="flex items-center gap-2 px-5 py-2.5 rounded-lg gradient-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-opacity">
            <Download className="w-4 h-4" /> Download PDF
          </button>
        </div>

        {/* Preview */}
        <div className="glass-card rounded-xl p-5">
          <h3 className="font-semibold mb-4">
            {reportType === 'sales' ? 'Sales' : reportType === 'stock' ? 'Stock' : 'Driver Charges'} Preview
          </h3>
          <div className="overflow-x-auto">
            {reportType === 'sales' && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {['Date', 'Branch', 'Customer', 'Driver', 'Product', 'Color', 'Qty', 'Price', 'DC', 'Collection'].map(h => (
                      <th key={h} className="text-left py-2 px-2 text-muted-foreground font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredSales.map(s => (
                    <tr key={s.id} className="border-b border-border/30 hover:bg-muted/20">
                      <td className="py-2 px-2">{s.date}</td>
                      <td className="py-2 px-2">{s.branchName}</td>
                      <td className="py-2 px-2">{s.customerNumber}</td>
                      <td className="py-2 px-2">{s.driverName}</td>
                      <td className="py-2 px-2">{s.product}</td>
                      <td className="py-2 px-2">{s.color}</td>
                      <td className="py-2 px-2 font-mono">{s.quantity}</td>
                      <td className="py-2 px-2 font-mono">₹{s.price}</td>
                      <td className="py-2 px-2 font-mono">₹{s.driverCharge}</td>
                      <td className="py-2 px-2 font-mono font-semibold">₹{s.collection}</td>
                    </tr>
                  ))}
                  {filteredSales.length === 0 && (
                    <tr><td colSpan={10} className="py-8 text-center text-muted-foreground">No data found</td></tr>
                  )}
                </tbody>
              </table>
            )}
            {reportType === 'stock' && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {['Branch', 'Category', 'Shelf Size', 'Color', 'Quantity'].map(h => (
                      <th key={h} className="text-left py-2 px-2 text-muted-foreground font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stockData.map((s, i) => (
                    <tr key={i} className="border-b border-border/30 hover:bg-muted/20">
                      <td className="py-2 px-2">{s.branch}</td>
                      <td className="py-2 px-2">{s.category}</td>
                      <td className="py-2 px-2">{s.shelfSize}</td>
                      <td className="py-2 px-2">{s.color}</td>
                      <td className="py-2 px-2 font-mono">{s.quantity}</td>
                    </tr>
                  ))}
                  {stockData.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No stock data found</td></tr>
                  )}
                </tbody>
              </table>
            )}
            {reportType === 'driver' && (() => {
              const driverData = new Map<string, { trips: number; charges: number; collection: number }>();
              filteredSales.forEach(s => {
                const d = driverData.get(s.driverName) || { trips: 0, charges: 0, collection: 0 };
                d.trips++;
                d.charges += s.driverCharge;
                d.collection += s.collection;
                driverData.set(s.driverName, d);
              });
              return (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-2 text-muted-foreground font-medium">Driver Name</th>
                      <th className="text-left py-2 px-2 text-muted-foreground font-medium">Total Trips</th>
                      <th className="text-left py-2 px-2 text-muted-foreground font-medium">Total Charges</th>
                      <th className="text-left py-2 px-2 text-muted-foreground font-medium">Total Collection</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from(driverData.entries()).map(([name, d]) => (
                      <tr key={name} className="border-b border-border/30 hover:bg-muted/20">
                        <td className="py-2 px-2">{name}</td>
                        <td className="py-2 px-2 font-mono">{d.trips}</td>
                        <td className="py-2 px-2 font-mono">₹{d.charges}</td>
                        <td className="py-2 px-2 font-mono">₹{d.collection}</td>
                      </tr>
                    ))}
                    {driverData.size === 0 && (
                      <tr><td colSpan={4} className="py-8 text-center text-muted-foreground">No driver data found</td></tr>
                    )}
                  </tbody>
                </table>
              );
            })()}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
