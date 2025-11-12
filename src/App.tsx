// src/App.tsx
import React, { useState, useEffect } from 'react';
import { db, Recipe } from './db';
import ImportCSV from './ImportCSV';
import './App.css';
import { makeRecipeKey, normalizeText, normalizeSize, normalizeIngredients, normalizeInstructions } from './normalize';

export default function App() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<Recipe[]>([]);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [animatedCount, setAnimatedCount] = useState(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAutumn, setShowAutumn] = useState(false); // hiệu ứng theo mùa

  useEffect(() => {
    loadRecipes();
    const isNovember = new Date().getMonth() === 10;
    if (isNovember) setShowAutumn(true);
    const hideTimer = setTimeout(() => setShowAutumn(false), 7000);
    return () => clearTimeout(hideTimer);
  }, []);

  // Counter ease-out mượt như odometer
  useEffect(() => {
    const startVal = 0;
    const endVal = totalCount;
    const duration = 900; // ms
    const start = performance.now();
    let raf = 0;
    const easeOutQuad = (t: number) => t * (2 - t);
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = easeOutQuad(progress);
      const current = Math.round(startVal + (endVal - startVal) * eased);
      setAnimatedCount(current);
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [totalCount]);

  const loadRecipes = async () => {
    setLoading(true);
    try {
      const allRecipes = await db.getAll();
      setRecipes(allRecipes);
      setTotalCount(allRecipes.length);
      setSearchResults([]);
      setSelectedRecipe(null);
    } catch (error) {
      console.error('Lỗi khi tải công thức:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshData = async () => {
    await loadRecipes();
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (query.trim() === '') {
      setSearchResults([]);
      setSelectedRecipe(null);
      return;
    }
    const q = query.toLowerCase();
    const results = recipes.filter(r =>
      r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)
    );
    setSearchResults(results);
    setSelectedRecipe(null);
  };

  const handleSelectRecipe = (recipe: Recipe) => setSelectedRecipe(recipe);

  const clearDatabase = async () => {
    if (window.confirm('Bạn có chắc muốn xoá toàn bộ dữ liệu công thức không?')) {
      try {
        await db.clear();
        setRecipes([]);
        setSearchResults([]);
        setSelectedRecipe(null);
        setTotalCount(0);
        alert('Đã xoá dữ liệu. Hãy tải lên file CSV mới.');
      } catch (error) {
        console.error('Lỗi khi xoá dữ liệu:', error);
        alert('Lỗi khi xoá dữ liệu.');
      }
    }
  };

  const scoreOf = (r: Recipe): number => {
    const ing = r.ingredients ? r.ingredients.length : 0;
    const inst = r.instructions ? r.instructions.length : 0;
    const size = r.size ? Math.min(r.size.length, 60) : 0;
    return ing * 2 + inst * 2 + size;
  };

  const dedupeDB = async () => {
    const all = await db.getAll();
    if (all.length === 0) {
      alert('Không có dữ liệu để xử lý.');
      return;
    }
    const groups = new Map<string, Recipe[]>();
    for (const r of all) {
      const key = makeRecipeKey(r.name, r.category, r.size);
      const arr = groups.get(key);
      if (arr) arr.push(r);
      else groups.set(key, [r]);
    }
    const toDelete: string[] = [];
    let groupsAffected = 0;
    for (const [, arr] of groups) {
      if (arr.length <= 1) continue;
      groupsAffected++;
      arr.sort((a, b) => scoreOf(b) - scoreOf(a));
      const remove = arr.slice(1);
      for (const r of remove) toDelete.push(r.id);
    }
    if (!toDelete.length) {
      alert('Không phát hiện bản trùng.');
      return;
    }
    try {
      await db.bulkDel(toDelete);
      await loadRecipes();
      alert(`Đã xoá ${toDelete.length} bản ghi trùng trong ${groupsAffected} nhóm.`);
    } catch (error) {
      console.error('Lỗi khi xóa dữ liệu trùng:', error);
      alert('Lỗi khi xóa dữ liệu trùng.');
    }
  };

  if (loading) {
    return (
      <div className="App" style={{ textAlign: 'center', padding: '50px' }}>
        <h1>Đang tải…</h1>
      </div>
    );
  }

  return (
    <div className="App" style={{
      fontFamily: 'Inter, Arial, sans-serif',
      backgroundColor: '#f6fff6',
      minHeight: '100vh',
      padding: '20px',
      color: '#213030',
      animation: 'appIn 640ms ease-out both'
    }}>
      <style>{`
        /* Xuất hiện tổng thể */
        @keyframes appIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        /* Shine lướt qua header 1 lần */
        @keyframes shineSweep {
          0%   { left: -30%; opacity: 0; }
          10%  { opacity: 0.35; }
          50%  { opacity: 0.55; }
          100% { left: 130%; opacity: 0; }
        }
        /* Lá rơi */
        @keyframes leafFall {
          0%   { transform: translate3d(0,-10vh,0) rotate(0deg); opacity: 0; }
          10%  { opacity: 0.9; }
          50%  { transform: translate3d(30px,50vh,0) rotate(80deg); }
          100% { transform: translate3d(-10px,110vh,0) rotate(160deg); opacity: 0; }
        }
        /* Detail: vào mượt, premium */
        @keyframes detailIn {
          from { opacity: 0; transform: translateY(8px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        /* Card vào nhẹ */
        @keyframes cardIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        /* Vạch nhấn dưới tiêu đề */
        @keyframes underlineGrow {
          from { transform: scaleX(0); opacity: 0; }
          30%  { opacity: 1; }
          to   { transform: scaleX(1); opacity: 1; }
        }
        /* Stagger list: xuất hiện êm */
        @keyframes listIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        /* Footer responsive */
        .footer-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 16px; justify-content: flex-start; }
        .upload-card { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        @media (max-width: 560px) {
          .footer-actions { justify-content: center; }
          .footer-actions button { width: 100%; max-width: 320px; }
          .wm-footer { bottom: 0; background: rgba(255,255,255,0.95); backdrop-filter: blur(6px); }
          .upload-card { justify-content: center; text-align: center; }
        }
      `}</style>

      {/* Overlay lá rơi (tháng 11, tự tắt sau 7s) */}
      {showAutumn && (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 1 }}>
          {[...Array(10)].map((_, i) => {
            const left = Math.random() * 100;
            const delay = Math.random() * 0.8;
            const dur = 5.8 + Math.random() * 2.2;
            const size = 14 + Math.random() * 10;
            const leaf = ['🍂','🍁','🍃'][i % 3];
            const hueRotate = Math.round(Math.random() * 20 - 10);
            return (
              <span key={i} style={{
                position: 'absolute', top: '-10vh', left: `${left}%`, fontSize: `${size}px`,
                filter: `hue-rotate(${hueRotate}deg) saturate(0.9)`,
                animation: `leafFall ${dur}s linear ${delay}s both`, willChange: 'transform, opacity'
              }}>{leaf}</span>
            );
          })}
        </div>
      )}

      <header style={{
        position: 'relative',
        backgroundColor: '#eaf8ea',
        padding: '18px',
        borderRadius: 14,
        border: '1px solid rgba(34,139,34,0.08)',
        boxShadow: '0 6px 18px rgba(34,139,34,0.10), 0 2px 4px rgba(0,0,0,0.04)',
        marginBottom: 26
      }}>
        <div style={{
          position: 'absolute', top: 0, left: '-30%', height: '100%', width: '18%',
          background: 'linear-gradient(120deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.7) 50%, rgba(255,255,255,0) 100%)',
          transform: 'skewX(-18deg)', animation: 'shineSweep 1400ms ease-out 200ms 1 both', pointerEvents: 'none', zIndex: 0
        }} />
        <h1 style={{ position: 'relative', zIndex: 1, margin: 0, fontSize: '1.25rem', fontWeight: 700, letterSpacing: 0.4, color: '#213030' }}>
          Water Memo - Tra cứu công thức
        </h1>
        <div style={{ marginTop: 10, position: 'relative', zIndex: 1 }}>
          <div style={{
            display: 'inline-block', backgroundColor: '#fff', padding: '8px 14px', borderRadius: 10,
            border: '1px solid rgba(34,139,34,0.12)', boxShadow: '0 3px 8px rgba(34,139,34,0.06)'
          }}>
            <span style={{ fontSize: '0.98rem', color: '#2b3b36' }}>Tổng số công thức:</span>
            <strong style={{ color: '#27ae60', fontSize: '1.25em', marginLeft: 10 }}>{animatedCount}</strong>
          </div>
        </div>
      </header>

      <main style={{
        maxWidth: 880,
        margin: '0 auto',
        padding: 26,
        backgroundColor: '#ffffff',
        borderRadius: 18,
        border: '1px solid rgba(34,139,34,0.04)',
        boxShadow: '0 10px 30px rgba(34,139,34,0.09), 0 4px 10px rgba(0,0,0,0.06)'
      }}>
        <div style={{
          padding: 16,
          background: '#f8fff8',
          borderRadius: 12,
          boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.03), 0 6px 16px rgba(34,139,34,0.06)'
        }}>
          <input
            type="text"
            placeholder="Nhập tên thức uống"
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            style={{
              width: '86%',
              padding: '14px 18px',
              fontSize: '1rem',
              color: '#213030',
              border: '1px solid rgba(34,139,34,0.12)',
              borderRadius: 10,
              boxShadow: '0 3px 10px rgba(34,139,34,0.06), inset 0 1px 2px rgba(255,255,255,0.85)',
              transition: 'transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease'
            }}
            onFocus={(e) => {
              e.currentTarget.style.boxShadow = '0 8px 22px rgba(34,139,34,0.12), inset 0 1px 3px rgba(255,255,255,1)';
              e.currentTarget.style.borderColor = 'rgba(34,139,34,0.22)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onBlur={(e) => {
              e.currentTarget.style.boxShadow = '0 3px 10px rgba(34,139,34,0.06), inset 0 1px 2px rgba(255,255,255,0.85)';
              e.currentTarget.style.borderColor = 'rgba(34,139,34,0.12)';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          />
        </div>

        {searchResults.length > 0 && !selectedRecipe && (
          <div className="suggestions" style={{ marginTop: 16 }}>
            <h3 style={{ margin: '0 0 8px 0' }}>Kết quả tìm kiếm ({searchResults.length}):</h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {searchResults.map((recipe, i) => (
                <li
                  key={recipe.id}
                  onClick={() => handleSelectRecipe(recipe)}
                  style={{
                    padding: '12px',
                    borderBottom: '1px solid #eee',
                    cursor: 'pointer',
                    backgroundColor: '#f9f9f9',
                    marginBottom: '5px',
                    borderRadius: '8px',
                    transition: 'background-color 0.2s, transform 0.2s',
                    opacity: 0,
                    animation: `listIn 360ms ease-out ${i * 40}ms both`
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f0f7f0';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#f9f9f9';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <strong>{recipe.name}</strong>
                  <br />
                  <small style={{ color: '#666' }}>
                    {recipe.category} • {normalizeSize(recipe.size)}
                  </small>
                </li>
              ))}
            </ul>
          </div>
        )}

        {selectedRecipe && (
          <div className="recipe-detail" style={{ marginTop: 8, position: 'relative', animation: 'detailIn 480ms ease-out both' }}>
            <button
              onClick={() => setSelectedRecipe(null)}
              style={{
                backgroundColor: '#007aff',
                color: 'white',
                padding: '8px 12px',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                marginBottom: '16px',
                fontSize: '14px',
                fontWeight: 500
              }}
            >
              ← Quay lại tìm kiếm
            </button>

            <h2 style={{ margin: '0 0 8px 0', fontSize: '1.35rem', color: '#163d2a' }}>{selectedRecipe.name}</h2>
            {/* Vạch nhấn premium chạy 1 lần */}
            <div style={{
              height: 3,
              borderRadius: 999,
              background: 'linear-gradient(90deg, rgba(39,174,96,0) 0%, rgba(39,174,96,0.25) 15%, rgba(39,174,96,0.5) 50%, rgba(39,174,96,0.25) 85%, rgba(39,174,96,0) 100%)',
              transform: 'scaleX(0)',
              transformOrigin: 'left',
              animation: 'underlineGrow 900ms 120ms ease-out forwards',
              margin: '0 0 14px 0'
            }} />

            {/* Chips thông tin */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <span style={{
                backgroundColor: '#f0fff3',
                border: '1px solid rgba(34,139,34,0.15)',
                borderRadius: 999,
                padding: '6px 10px',
                fontSize: '0.9rem',
                color: '#2d5935'
              }}>📂 Danh mục: <strong style={{ color: '#236e3b' }}>{selectedRecipe.category}</strong></span>
              <span style={{
                backgroundColor: '#f0fff7',
                border: '1px solid rgba(34,139,34,0.15)',
                borderRadius: 999,
                padding: '6px 10px',
                fontSize: '0.9rem',
                alignItems: 'center',
                color: '#2d5935'
              }}>🥤 Ly/Kích cỡ: <strong style={{ color: '#236e3b' }}>{normalizeSize(selectedRecipe.size)}</strong></span>
            </div>

            {/* Thành phần */}
            <div style={{ marginTop: '18px' }}>
              <h3 style={{ margin: '0 0 8px 0' }}>Thành phần (Định lượng):</h3>
              {!selectedRecipe.ingredients || selectedRecipe.ingredients.trim() === '' ? (
                <p style={{ color: '#999' }}>Không có thông tin.</p>
              ) : (
                <div
                  style={{
                    whiteSpace: 'pre-line',
                    lineHeight: '1.9',
                    marginLeft: 0,
                    padding: '14px',
                    borderRadius: 12,
                    background: 'linear-gradient(#ffffff,#ffffff) padding-box, linear-gradient(135deg, rgba(34,139,34,0.18), rgba(34,139,34,0.05)) border-box',
                    border: '1px solid transparent',
                    boxShadow: '0 8px 20px rgba(34,139,34,0.06)',
                    animation: 'cardIn 360ms ease-out both'
                  }}
                >
                  {selectedRecipe.ingredients}
                </div>
              )}
            </div>

            {/* Cách làm */}
            <div style={{ marginTop: '18px' }}>
              <h3 style={{ margin: '0 0 8px 0' }}>Cách làm:</h3>
              {!selectedRecipe.instructions || selectedRecipe.instructions.trim() === '' ? (
                <p style={{ color: '#999' }}>Không có thông tin.</p>
              ) : (
                <div
                  style={{
                    whiteSpace: 'pre-line',
                    lineHeight: '1.9',
                    marginLeft: 0,
                    padding: '14px',
                    borderRadius: 12,
                    background: 'linear-gradient(#ffffff,#ffffff) padding-box, linear-gradient(135deg, rgba(34,139,34,0.18), rgba(34,139,34,0.05)) border-box',
                    border: '1px solid transparent',
                    boxShadow: '0 8px 20px rgba(34,139,34,0.06)',
                    animation: 'cardIn 360ms ease-out 80ms both',
                    fontFamily: 'inherit'
                  }}
                >
                  {selectedRecipe.instructions}
                </div>
              )}
            </div>
          </div>
        )}

        {searchQuery && searchResults.length === 0 && !selectedRecipe && (
          <div className="no-results" style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
            <p>Không tìm thấy công thức nào phù hợp với "<strong>{searchQuery}</strong>".</p>
          </div>
        )}

        {!searchQuery && recipes.length === 0 && (
          <div className="no-data" style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
            <h3>Chào mừng!</h3>
            <p>Hãy tải lên file CSV để thêm công thức và bắt đầu tra cứu.</p>
          </div>
        )}
      </main>

      {/* Footer: upload đẹp + nút responsive căn giữa trên màn hình nhỏ */}
      <footer className="wm-footer" style={{ padding: '16px', borderTop: '1px solid #eee', marginTop: '32px' }}>
        <div className="upload-card" style={{
          gap: 12,
          padding: '12px 16px',
          background: 'linear-gradient(180deg, #f9fff9, #f7fff7)',
          border: '1px dashed rgba(34,139,34,0.25)',
          borderRadius: 12,
          boxShadow: '0 4px 12px rgba(34,139,34,0.08)'
        }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 36, height: 36,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #ecfff0, #e6ffee)',
            boxShadow: '0 2px 8px rgba(34,139,34,0.12)'
          }}>📤</span>
          <div style={{ fontWeight: 600, color: '#21523a' }}>Tải CSV công thức</div>
          {/* Component upload */}
          <ImportCSV onImported={refreshData} />
        </div>

        <div className="footer-actions">
          <button
            onClick={dedupeDB}
            style={{
              backgroundColor: '#ff9f0a',
              color: 'white',
              padding: '10px 20px',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500,
              transition: 'background-color 0.2s, transform 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#e68a00'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ff9f0a'; e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            🔄 Xóa dữ liệu bị trùng
          </button>

          <button
            onClick={clearDatabase}
            style={{
              backgroundColor: '#ff3b30',
              color: 'white',
              padding: '10px 20px',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500,
              transition: 'background-color 0.2s, transform 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#e63329'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ff3b30'; e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            🗑️ Xoá Toàn Bộ Dữ Liệu
          </button>
        </div>
      </footer>
    </div>
  );
}