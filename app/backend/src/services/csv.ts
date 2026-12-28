type Value = string | number | null

function toCell(value: Value) {
  let text = String(value ?? '')
  // Excel runs text that starts like this as a formula, so it gets a ' in front.
  if (typeof value === 'string' && /^\s*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

// A file that Excel and Google Sheets can open. Excel needs the first character
// to show Urdu correctly.
export function makeCsv(rows: Value[][]) {
  return `\uFEFF${rows.map((row) => `${row.map(toCell).join(',')}\r\n`).join('')}`
}
