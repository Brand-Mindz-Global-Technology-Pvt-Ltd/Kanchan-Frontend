import type { ReactNode } from "react";

interface Column {
  key: string;
  header: string;
  render?: (value: any, row: any) => ReactNode;
}

interface AdminTableProps {
  columns: Column[];
  data: any[];
  onRowClick?: (row: any) => void;
}

function AdminTable({ columns, data, onRowClick }: AdminTableProps) {
  return (
    <div className="w-full min-w-0 overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch]">
      <table className="w-full min-w-[680px] lg:min-w-0">
        <thead className="border-b-2 border-[#E8F0E5]">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className="whitespace-nowrap px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#06452E] sm:px-4 sm:py-4"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E8F0E5]">
          {data.map((row, index) => (
            <tr
              key={index}
              onClick={() => onRowClick?.(row)}
              className={`transition-colors hover:bg-[#F8F9F7] ${onRowClick ? "cursor-pointer" : ""}`}
            >
              {columns.map((column) => (
                <td key={column.key} className="max-w-[280px] px-3 py-3 text-sm text-[#5A6C60] sm:px-4 sm:py-4">
                  {column.render ? column.render(row[column.key], row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {data.length === 0 && (
        <div className="px-6 py-12 text-center text-[#7A8C80]">No data available</div>
      )}
    </div>
  );
}

export default AdminTable;