import { Fragment } from "react";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";
import "./AdminPagination.css";

export default function AdminPagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = "registros",
  ariaLabel = "Paginación",
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const firstItem = totalItems ? (currentPage - 1) * pageSize + 1 : 0;
  const lastItem = Math.min(currentPage * pageSize, totalItems);
  const rangeStart = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  const pages = [...new Set([
    1,
    ...Array.from({ length: Math.min(3, totalPages) }, (_, index) => rangeStart + index),
    totalPages,
  ])].sort((a, b) => a - b);

  return (
    <div className="admin-pagination">
      <p className="admin-pagination-summary">
        Mostrando <strong>{firstItem}-{lastItem}</strong> de <strong>{totalItems}</strong> {itemLabel}
      </p>
      {totalPages > 1 ? (
        <nav className="admin-pagination-controls" aria-label={ariaLabel}>
          <button type="button" onClick={() => onPageChange(Math.max(1, currentPage - 1))} disabled={currentPage === 1} aria-label="Página anterior">
            <FaChevronLeft aria-hidden="true" />
          </button>
          {pages.map((page, index) => (
            <Fragment key={page}>
              {index > 0 && page - pages[index - 1] > 1 ? <span className="admin-pagination-ellipsis" aria-hidden="true">…</span> : null}
              <button
                type="button"
                onClick={() => onPageChange(page)}
                className={currentPage === page ? "is-current" : ""}
                aria-current={currentPage === page ? "page" : undefined}
                aria-label={`Página ${page}`}
              >
                {page}
              </button>
            </Fragment>
          ))}
          <button type="button" onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages} aria-label="Página siguiente">
            <FaChevronRight aria-hidden="true" />
          </button>
        </nav>
      ) : null}
    </div>
  );
}
