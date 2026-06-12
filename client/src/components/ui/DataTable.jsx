import LoadingSpinner, { Skeleton } from './LoadingSpinner';
import EmptyState from './EmptyState';

/**
 * columns: [{ key, header, render?(row), className?, headerClassName? }]
 * rows: array
 * rowKey: (row) => string
 */
export default function DataTable({
  columns,
  rows = [],
  rowKey = (r, i) => r.id || i,
  loading = false,
  empty,
  onRowClick,
  className = '',
}) {
  if (loading) {
    return (
      <div className="table-wrap p-4">
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!rows.length) {
    return empty || <EmptyState />;
  }

  return (
    <div className={`table-wrap ${className}`}>
      <table className="table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.headerClassName || ''}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={rowKey(row, i)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={onRowClick ? 'cursor-pointer' : ''}
            >
              {columns.map((c) => (
                <td key={c.key} className={c.className || ''}>
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export { LoadingSpinner };
