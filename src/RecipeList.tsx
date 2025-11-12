// src/components/RecipeList.tsx (ví dụ hiển thị trong list)
import React from 'react';
import { Recipe } from '../db';
import RecipeDetail from './RecipeDetail';

interface RecipeListProps {
  recipes: Recipe[];
}

export default function RecipeList({ recipes }: RecipeListProps) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const selected = recipes.find(r => r.id === selectedId);

  return (
    <div style={{ display: 'flex', gap: '16px', padding: '16px' }}>
      {/* Danh sách */}
      <div style={{ flex: 1, borderRight: '1px solid #eee', paddingRight: '16px' }}>
        <h3>Danh sách công thức</h3>
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {recipes.map(recipe => (
            <li
              key={recipe.id}
              onClick={() => setSelectedId(recipe.id)}
              style={{
                padding: '12px',
                margin: '8px 0',
                background: selectedId === recipe.id ? '#e3f2fd' : '#f5f5f5',
                borderRadius: '4px',
                cursor: 'pointer',
                transition: 'background 0.2s',
                border: selectedId === recipe.id ? '2px solid #2196F3' : 'none'
              }}
            >
              <strong>{recipe.name}</strong>
              <br />
              <small style={{ color: '#666' }}>{recipe.category}</small>
            </li>
          ))}
        </ul>
      </div>

      {/* Chi tiết */}
      <div style={{ flex: 1 }}>
        {selected ? (
          <RecipeDetail recipe={selected} />
        ) : (
          <p style={{ color: '#999' }}>Chọn một công thức để xem chi tiết</p>
        )}
      </div>
    </div>
  );
}