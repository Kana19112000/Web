// src/normalize.ts

// ===================================================================
// Các hàm tạo khóa (để so sánh, kiểm tra trùng lặp)
// ===================================================================
export function toComparableKey(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\ufeff/g, '') // bỏ BOM
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // bỏ dấu tiếng Việt
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/[\/\\]/g, ' ')
    .replace(/_+/g, ' ')
    .replace(/[^\w\s]/g, ' ') // bỏ ký tự đặc biệt
    .replace(/\s+/g, ' ')
    .trim();
}

export function toComparableValue(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\ufeff/g, '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[•▪●\-–—]+/g, ' ')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function makeRecipeKey(name: string, category: string, size?: string): string {
  const n = toComparableValue(name);
  const c = toComparableValue(category);
  const s = toComparableValue(size || '');
  const isUnknownSize = !s || s === 'khong xac dinh' || s === 'mac dinh';
  return `${n}|${c}${isUnknownSize ? '' : '|' + s}`;
}

// ===================================================================
// Các hàm chuẩn hóa nội dung hiển thị, phù hợp với dữ liệu có chứa /n
// ===================================================================

/**
 * Chuẩn hóa văn bản, chuyển `/n` thành ký tự xuống dòng `\n`, giữ nguyên các ký tự đặc biệt.
 */
export function normalizeText(input: string): string {
  if (!input) return '';
  let s = String(input);

  s = s.replace(/\ufeff/g, ''); // bỏ BOM
  s = s.replace(/\r\n/g, '\n'); // chuyển CRLF thành LF
  s = s.replace(/\\n|\/n/g, '\n'); // chuyển chuỗi "/n" hoặc "\n" thành ký tự xuống dòng
  s = s.replace(/\u00A0/g, ' ');   // bỏ space không khắc phục
  s = s.replace(/[ \t]+/g, ' ');   // gộp các khoảng trắng
  // Tách các dòng, bỏ dòng trống
  s = s
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .join('\n');

  return s.trim();
}

/**
 * Chuẩn hóa kích thước ly, nối các dòng thành chuỗi cách nhau bởi " • ".
 */
export function normalizeSize(input: string): string {
  const s = normalizeText(input);
  return s.split('\n').join(' • ');
}

/**
 * Chuẩn hóa thành phần từ dữ liệu có chứa ký tự phân tách như dấu phẩy, chấm phẩy.
 * Chuyển mỗi mục thành dòng mới.
 */
export function normalizeIngredients(input: string): string {
  if (!input) return '';
  let s = normalizeText(input);

  // Chuyển dấu phẩy và chấm phẩy thành xuống dòng
  s = s.replace(/[,;]\s*/g, '\n');

  // Xóa bullet hoặc ký tự đầu dòng
  return s
    .split('\n')
    .map(line => line.replace(/^[•▪●\-–—]\s*/, '').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Chuẩn hóa hướng dẫn, tách các bước bị viết liền bằng regex.
 */
export function normalizeInstructions(input: string): string {
  if (!input) return '';
  let s = normalizeText(input);

  // Chèn xuống dòng trước các bước có dạng "1. ..." hoặc "2. ..."
  s = s.replace(/(?<=\S)\s+(?=\d+[.)]\s)/g, '\n');

  return s
    .split('\n')
    .map(line => line.replace(/^[•\-–—]\s*/, '').trim())
    .filter(Boolean)
    .join('\n');
}