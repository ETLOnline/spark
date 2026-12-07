/** Minimal CSV export — no package. Escapes values containing a comma, quote, or newline per RFC 4180. */
function escapeCsvValue(value: string | number): string {
  const str = String(value)
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvValue).join(","))
    .join("\n")

  // Leading BOM so Excel/Numbers/Sheets detect UTF-8 instead of falling back
  // to a legacy codepage (Windows-1252 or MacRoman) and mangling non-ASCII
  // characters like "·" into "Â·"/"¬∑".
  const BOM = String.fromCharCode(0xfeff)
  const blob = new Blob([BOM + csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
