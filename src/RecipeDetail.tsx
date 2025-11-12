// src/components/RecipeDetail.tsx
import React from 'react';
import { Recipe } from '../db';

interface RecipeDetailProps {
  recipe: Recipe;
}

export default function RecipeDetail({ recipe }: RecipeDetailProps) {
  return (
    <div className="recipe-detail" style={{ padding: '16px' }}>
      <h2>{recipe.name}</h2>
      <p><strong>Danh mục:</strong> {recipe.category || 'Không xác định'}</p>
      <p><strong>Kích cỡ:</strong> {recipe.size || 'Không xác định'}</p>

      {/* Hiển thị Nguyên liệu */}
      <h3>Nguyên liệu:</h3>
      <div style={{ whiteSpace: 'pre-line', lineHeight: '1.8', marginLeft: '16px' }}>
        {recipe.ingredients || 'Không có nguyên liệu'}
      </div>

      {/* Hiển thị Cách làm */}
      <h3>Cách làm:</h3>
      <div style={{
        whiteSpace: 'pre-line',
        lineHeight: '1.8',
        marginLeft: '16px',
        background: '#f9f9f9',
        padding: '12px',
        borderRadius: '4px',
        border: '1px solid #e0e0e0'
      }}>
        {recipe.instructions || 'Không có hướng dẫn'}
      </div>
    </div>
  );
}