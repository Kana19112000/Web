// src/ImportCSV.tsx
import React, { useState } from 'react';
import Papa, { ParseResult } from 'papaparse';
import { v4 as uuid } from 'uuid';
import { db, Recipe } from './db';
import {
  toComparableKey,
  normalizeText,
  normalizeSize,
  normalizeIngredients,
  normalizeInstructions,
  makeRecipeKey,
} from './normalize.ts';

type Row = {
  category?: string;
  name?: string;
  size?: string;
  ingredients?: string;
  instructions?: string;
  [key: string]: string | undefined;
};

// Detect if CSV has header or is data-only
function detectCSVFormat(firstRow: string[]): boolean {
  if (!firstRow || firstRow.length === 0) return false;
  
  const firstCell = firstRow[0]?.toLowerCase() || '';
  
  // If first cell looks like header text
  if (firstCell.includes('danh') || firstCell.includes('category') || 
      firstCell.includes('ten') || firstCell.includes('name')) {
    return true; // Has header
  }
  
  // If first cell looks like data (category names)
  if (firstCell.includes('trà') || firstCell.includes('cà phê') || 
      firstCell.includes('sinh tố') || firstCell.includes('nước') ||
      firstCell.match(/^[A-Z\s]+$/)) {
    return false; // No header, direct data
  }
  
  return true; // Default assume has header
}

function mapHeaderToKey(rawHeader: string, index?: number): string {
  // Handle position-based mapping for headerless CSV
  if (typeof index === 'number') {
    switch (index) {
      case 0: return 'category';
      case 1: return 'id'; // Skip this column
      case 2: return 'name';
      case 3: return 'size';
      case 4: return 'ingredients';
      case 5: return 'instructions';
      default: return `column_${index}`;
    }
  }
  
  // Handle header-based mapping
  const h = toComparableKey(rawHeader);
  if (h === 'danh muc' || h === 'danhmuc' || h === 'category') return 'category';
  if (h === 'ten thuc uong' || h === 'ten do uong' || h === 'ten' || h === 'name' ||
      (h.includes('ten') && (h.includes('thuc') || h.includes('uong') || h.includes('do uong')))) return 'name';
  if (h === 'loai ly kich co' || h === 'loai ly' || h === 'kich co' || h === 'size' ||
      h.includes('loai ly') || h.includes('kich co') || h.includes('ly kich co')) return 'size';
  if (h === 'thanh phan dinh luong' || h === 'thanh phan' || h === 'nguyen lieu' || h === 'ingredients' ||
      (h.includes('thanh phan') || h.includes('nguyen lieu') || h.includes('dinh luong') || h.includes('ingredient'))) return 'ingredients';
  if (h === 'cach lam' || h === 'cach pha che' || h === 'cach pha' || h === 'huong dan' || h === 'instructions' ||
      ((h.includes('cach') && (h.includes('lam') || h.includes('pha'))) || h.includes('huong dan') || h.includes('instruction'))) return 'instructions';
  
  return rawHeader.trim();
}

function pickFallback(row: Row, keywords: string[]): string {
  for (const k of Object.keys(row)) {
    const tk = toComparableKey(k);
    if (keywords.some(kw => tk.includes(kw))) {
      const val = row[k];
      if (typeof val === 'string' && val.trim()) return val;
    }
  }
  return '';
}

const scoreOf = (r: Recipe): number => {
  const ing = r.ingredients ? r.ingredients.length : 0;
  const inst = r.instructions ? r.instructions.length : 0;
  const size = r.size ? Math.min(r.size.length, 60) : 0;
  return ing * 2 + inst * 2 + size;
};

const makeRecipeFromRow = (row: Row): Recipe => {
  const rawCategory = row.category ?? pickFallback(row, ['danh muc', 'category']);
  const rawName = row.name ?? pickFallback(row, ['ten thuc uong', 'name', 'ten']);
  const rawSize = row.size ?? pickFallback(row, ['loai ly', 'kich co', 'size', 'ly kich co']);
  const rawIngredients = row.ingredients ?? pickFallback(row, ['thanh phan', 'nguyen lieu', 'dinh luong', 'ingredients']);
  const rawInstructions = row.instructions ?? pickFallback(row, ['cach lam', 'cach pha', 'huong dan', 'instructions']);

  // DEBUG: Log raw data
  console.log('🔍 Raw row data:', {
    category: rawCategory?.slice(0, 50),
    name: rawName?.slice(0, 50),
    size: rawSize?.slice(0, 50),
    ingredients: rawIngredients?.slice(0, 100),
    instructions: rawInstructions?.slice(0, 100)
  });

  const recipe: Recipe = {
    id: uuid(),
    category: normalizeText(rawCategory || ''),
    name: normalizeText(rawName || ''),
    size: normalizeSize(rawSize || ''),
    ingredients: normalizeIngredients(rawIngredients || ''),
    instructions: normalizeInstructions(rawInstructions || ''),
  };

  // DEBUG: Log normalized data
  console.log('✅ Normalized recipe:', {
    category: recipe.category,
    name: recipe.name,
    size: recipe.size,
    ingredients: recipe.ingredients.slice(0, 100) + '...',
    instructions: recipe.instructions.slice(0, 100) + '...'
  });

  return recipe;
};

export default function ImportCSV({
  onImported,
}: {
  onImported?: (stats: { imported: number; updated: number; skipped: number }) => void;
}) {
  const [importedCount, setImportedCount] = useState<number>(0);
  const [skippedCount, setSkippedCount] = useState<number>(0);
  const [updatedCount, setUpdatedCount] = useState<number>(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    console.log('📁 Processing file:', file.name, 'Size:', file.size, 'bytes');

    setImportedCount(0);
    setSkippedCount(0);
    setUpdatedCount(0);
    setErrors([]);
    setIsProcessing(true);

    // First pass: detect format
    Papa.parse(file, {
      header: false,
      skipEmptyLines: 'greedy',
      preview: 1, // Only read first row
      complete: (previewResult) => {
        const firstRow = previewResult.data[0] as string[];
        const hasHeader = detectCSVFormat(firstRow);
        
        console.log('🔍 CSV Format Detection:', {
          firstRow: firstRow,
          hasHeader: hasHeader,
          columns: firstRow?.length
        });

        // Second pass: parse with correct settings
        Papa.parse<Row>(file, {
          header: hasHeader,
          skipEmptyLines: 'greedy',
          keepLineBreaks: true, // CRUCIAL: Preserve \n
          transformHeader: hasHeader ? (h: string) => mapHeaderToKey(h) : undefined,
          transform: (value: string, field: string | number) => {
            // For headerless CSV, map by position
            if (!hasHeader && typeof field === 'number') {
              const mappedField = mapHeaderToKey('', field);
              if (mappedField === 'id') return undefined; // Skip id column
            }
            return value;
          },
          complete: async (results: ParseResult<Row>) => {
            try {
              console.log('📊 Parse Results:', {
                total: results.data.length,
                errors: results.errors.length,
                meta: results.meta
              });

              if (results.errors.length > 0) {
                console.warn('⚠️ Parse Errors:', results.errors);
                setErrors(prev => [...prev, ...results.errors.map(e => e.message)]);
              }

              // Handle headerless CSV data
              let processedData: Row[] = [];
              
              if (!hasHeader) {
                // Convert array data to object
                processedData = (results.data as any[]).map((rowArray: string[]) => {
                  if (!Array.isArray(rowArray) || rowArray.length < 6) return null;
                  
                  return {
                    category: rowArray[0]?.trim(),
                    // skip rowArray[1] (id column)
                    name: rowArray[2]?.trim(),
                    size: rowArray[3]?.trim(),
                    ingredients: rowArray[4]?.trim(),
                    instructions: rowArray[5]?.trim()
                  };
                }).filter(Boolean) as Row[];
              } else {
                processedData = results.data;
              }

              console.log('🔄 Processed data sample:', processedData[0]);

              // Load existing recipes
              const existing = await db.getAll();
              const byKey = new Map<string, Recipe>();
              for (const r of existing) {
                byKey.set(makeRecipeKey(r.name, r.category, r.size), r);
              }

              // Filter valid rows
              const validRows = processedData.filter(r => {
                const hasName = r.name && r.name.trim().length > 0;
                const hasCategory = r.category && r.category.trim().length > 0;
                return hasName && hasCategory;
              });

              if (validRows.length === 0) {
                setErrors(prev => [...prev, `❌ Không tìm thấy dữ liệu hợp lệ. Kiểm tra format CSV:\n- Cần có ít nhất 6 cột\n- Cột 1: Danh mục, Cột 3: Tên, Cột 4: Kích cỡ, Cột 5: Nguyên liệu, Cột 6: Cách làm`]);
                setIsProcessing(false);
                return;
              }

              console.log(`✅ Valid rows: ${validRows.length}/${processedData.length}`);

              let imported = 0;
              let skipped = 0;
              let updated = 0;

              for (const row of validRows) {
                try {
                  const recipe = makeRecipeFromRow(row);
                  const key = makeRecipeKey(recipe.name, recipe.category, recipe.size);

                  if (!recipe.name || !recipe.category) {
                    console.warn('⚠️ Skipping invalid recipe:', { name: recipe.name, category: recipe.category });
                    skipped++;
                    continue;
                  }

                  const hit = byKey.get(key);
                  if (!hit) {
                    await db.set(recipe);
                    byKey.set(key, recipe);
                    imported++;
                    console.log('➕ Imported:', recipe.name);
                  } else {
                    // Update if new version is better
                    if (scoreOf(recipe) > scoreOf(hit)) {
                      const merged: Recipe = { ...recipe, id: hit.id };
                      await db.set(merged);
                      byKey.set(key, merged);
                      updated++;
                      console.log('🔄 Updated:', recipe.name);
                    } else {
                      skipped++;
                      console.log('⏭️ Skipped (duplicate):', recipe.name);
                    }
                  }
                } catch (recipeError: any) {
                  console.error('❌ Error processing recipe:', recipeError);
                  setErrors(prev => [...prev, `Lỗi xử lý công thức "${row.name}": ${recipeError.message}`]);
                  skipped++;
                }
              }

              setImportedCount(imported);
              setSkippedCount(skipped);
              setUpdatedCount(updated);

              // Call callback to refresh UI
              onImported?.({ imported, updated, skipped });

              const message = `🎉 Import hoàn tất!\n✅ Nhập mới: ${imported}\n🔄 Cập nhật: ${updated}\n⏭️ Bỏ qua: ${skipped}`;
              alert(message);
              console.log('📈 Import Summary:', { imported, updated, skipped });

            } catch (e: any) {
              console.error('💥 Import error:', e);
              setErrors(prev => [...prev, `Lỗi import: ${e?.message || 'Không xác định'}`]);
            } finally {
              setIsProcessing(false);
            }
          },
          error: (err: Error) => {
            console.error('💥 Papa.parse error:', err);
            setErrors(prev => [...prev, `Lỗi đọc file CSV: ${err.message}`]);
            setIsProcessing(false);
          },
        });
      },
      error: (err: Error) => {
        console.error('💥 Preview error:', err);
        setErrors(prev => [...prev, `Lỗi preview file: ${err.message}`]);
        setIsProcessing(false);
      }
    });
  };

  return (
    <div style={{ padding: '16px', borderTop: '1px solid #eee', marginTop: '16px' }}>
      <h3>📊 Quản lý dữ liệu</h3>
      <p style={{ fontSize: '14px', color: '#666', marginBottom: '12px' }}>
        Hỗ trợ CSV với/không header. Format: Danh mục, ID, Tên, Kích cỡ, Nguyên liệu, Cách làm
      </p>
      
      <label
        htmlFor="file-upload"
        className="custom-file-upload"
        style={{
          opacity: isProcessing ? 0.5 : 1,
          display: 'inline-block',
          padding: '12px 20px',
          border: '2px solid #667eea',
          borderRadius: '8px',
          cursor: isProcessing ? 'not-allowed' : 'pointer',
          backgroundColor: isProcessing ? '#f5f5f5' : '#667eea',
          color: isProcessing ? '#999' : 'white',
          fontWeight: '600',
          fontSize: '14px',
          transition: 'all 0.3s ease',
          boxShadow: isProcessing ? 'none' : '0 2px 8px rgba(102, 126, 234, 0.3)'
        }}
      >
        {isProcessing ? '⏳ Đang xử lý...' : '📁 Tải lên file CSV'}
      </label>
      <input
        id="file-upload"
        type="file"
        accept=".csv,text/csv"
        onChange={handleFileChange}
        disabled={isProcessing}
        style={{ display: 'none' }}
      />

      {(importedCount > 0 || skippedCount > 0 || updatedCount > 0) && (
        <div style={{
          marginTop: '16px',
          padding: '12px',
          background: 'linear-gradient(135deg, #e8f5e9 0%, #f3e5f5 100%)',
          borderRadius: '8px',
          border: '1px solid #4caf50'
        }}>
          <p style={{ margin: '0', color: '#2e7d32', fontWeight: '600', fontSize: '14px' }}>
            ✅ <strong>Nhập mới:</strong> {importedCount} • 
            🔄 <strong>Cập nhật:</strong> {updatedCount} • 
            ⏭️ <strong>Bỏ qua:</strong> {skippedCount}
          </p>
        </div>
      )}

      {errors.length > 0 && (
        <div style={{ marginTop: '16px' }}>
          <h4 style={{ color: '#d32f2f', margin: '0 0 8px 0', fontSize: '16px' }}>
            ❌ Lỗi ({errors.length}):
          </h4>
          <pre style={{
            color: '#d32f2f',
            whiteSpace: 'pre-wrap',
            background: '#ffebee',
            padding: '12px',
            borderRadius: '6px',
            border: '1px solid #ffcdd2',
            maxHeight: '300px',
            overflow: 'auto',
            margin: '0',
            fontSize: '12px',
            fontFamily: 'monospace'
          }}>
            {errors.join('\n\n---\n\n')}
          </pre>
          <button
            onClick={() => setErrors([])}
            style={{
              marginTop: '8px',
              padding: '6px 12px',
              background: '#f44336',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            🗑️ Xóa lỗi
          </button>
        </div>
      )}

      {isProcessing && (
        <div style={{
          marginTop: '16px',
          padding: '12px',
          background: '#fff3e0',
          borderRadius: '6px',
          border: '1px solid #ffb74d',
          textAlign: 'center'
        }}>
          <p style={{ margin: '0', color: '#ef6c00', fontSize: '14px' }}>
            ⏳ Đang xử lý file CSV... Vui lòng đợi.
          </p>
        </div>
      )}
    </div>
  );
}