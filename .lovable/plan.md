

## Plan: Add Size to Sales + Fix Stock Reduction

### Problem
Sales entries currently only capture Product and Color. Stock reduction matches on `category + color` but ignores shelf size, causing incorrect stock deductions (e.g., selling a size-5 JUMBO deducts from any JUMBO of that color).

### Changes

**1. `src/lib/types.ts` — Add `shelfSize` to SalesEntry**
- Add `shelfSize: string` field to the `SalesEntry` interface

**2. `src/pages/BranchPage.tsx` — Add Size dropdown to sales form**
- Add `shelfSize` to `saleForm` state (default `''`)
- Add a Size `<select>` dropdown between Color and Quantity, populated from `CATEGORIES[product].shelfSizes` plus any custom sizes in current stock for that category
- Make size mandatory in `handleSale` validation (`!saleForm.shelfSize` check)
- Show available stock quantity next to the Add Sale button for the selected Product+Color+Size combo
- Block submission if available stock is 0 (with toast error "Insufficient stock")

**3. `src/lib/store.ts` — Fix stock reduction to use Product+Color+Size**
- `addSale`: Change stock lookup from `s.category === sale.product && s.color === sale.color` to also match `s.shelfSize === sale.shelfSize`
- `updateSale`: Same fix for both old-sale restore and new-sale deduction
- `deleteSale`: Same fix for stock restoration

**4. `src/pages/BranchPage.tsx` — Update sales history table**
- Add "Size" column header between "Color" and "Qty"
- Display `sale.shelfSize` in each row
- In edit mode, show a Size dropdown (same as the form)

### Files Changed
| File | Change |
|------|--------|
| `src/lib/types.ts` | Add `shelfSize: string` to `SalesEntry` |
| `src/lib/store.ts` | Fix `addSale`, `updateSale`, `deleteSale` stock matching to include `shelfSize` |
| `src/pages/BranchPage.tsx` | Add Size dropdown to sale form + sales table, add stock availability check |

