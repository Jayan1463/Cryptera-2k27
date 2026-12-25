export type CsvColumn = {
  key: string;
  label?: string;
};

function escapeCsvCell(value: unknown): string {
  let text =
    value === null || value === undefined
      ? ''
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(
  rows: Record<string, unknown>[],
  columns: CsvColumn[],
): string {
  const header = columns.map((column) => escapeCsvCell(column.label ?? column.key));
  const body = rows.map((row) =>
    columns
      .map((column) => escapeCsvCell(row[column.key]))
      .join(','),
  );
  return [header.join(','), ...body].join('\r\n');
}

export function csvResponse(
  csv: string,
  filename: string,
): Response {
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
