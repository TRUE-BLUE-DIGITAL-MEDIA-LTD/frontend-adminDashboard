import React, { useState } from "react";
import {
  useIntimateInfoContents,
  useDeleteIntimateInfoContent,
} from "../../react-query/intimate-info-content";
import { FaPlus, FaSearch, FaEdit, FaTrash } from "react-icons/fa";
import { Dropdown } from "../ui/dropdown";
import { InputText } from "../ui/inputText";
import Swal from "../ui/swal";

type Props = {
  onCreateNew: () => void;
  onEdit: (id: string) => void;
};

const statusOptions = [
  { label: "All", value: "" },
  { label: "Publish", value: "publish" },
  { label: "Unpublish", value: "unpublish" },
];

const sortOptions = [
  { label: "Newest First", value: "desc" },
  { label: "Oldest First", value: "asc" },
];

const IntimateInfoContentList = ({ onCreateNew, onEdit }: Props) => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const { data, isLoading } = useIntimateInfoContents({
    page,
    limit: 10,
    search: search || undefined,
    status: status || undefined,
    sortBy: "createAt",
    sortOrder,
  });

  const deleteMutation = useDeleteIntimateInfoContent();

  const handleDelete = async (id: string) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it!",
    });

    if (result.isConfirmed) {
      try {
        await deleteMutation.mutateAsync(id);
        Swal.fire("Deleted!", "Your content has been deleted.", "success");
      } catch (error) {
        Swal.fire("Error!", "Failed to delete.", "error");
      }
    }
  };

  return (
    <div className="flex h-full w-full flex-col gap-4 overflow-auto rounded-xl bg-panel p-4 sm:gap-6 sm:p-6 shadow-md transition-all hover:shadow-lg">
      <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
        <h2 className="text-2xl font-bold text-fg">Content Management</h2>
        <button
          onClick={onCreateNew}
          className="flex min-h-10 items-center gap-2 rounded-md bg-blue-600 px-4 py-2 font-medium text-white transition-colors hover:bg-blue-700"
        >
          <FaPlus /> Create New
        </button>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <FaSearch
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle"
          />
          <InputText
            placeholder="Search by title or keyword..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="min-h-10 w-full rounded-md border border-line py-2 pl-10 pr-4 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <Dropdown
        panelClassName="oxy-overlay-panel"
          value={status}
          options={statusOptions}
          onChange={(e) => {
            setStatus(e.value);
            setPage(1);
          }}
          placeholder="Filter by Status"
          className="w-full md:w-48"
        />

        <Dropdown
        panelClassName="oxy-overlay-panel"
          value={sortOrder}
          options={sortOptions}
          onChange={(e) => {
            setSortOrder(e.value);
            setPage(1);
          }}
          placeholder="Sort By"
          className="w-full md:w-48"
        />
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-blue-500"></div>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm text-fg-muted">
              <thead className="bg-panel-raised text-xs uppercase text-fg-muted">
                <tr>
                  <th className="px-3 py-3 sm:px-6">Title</th>
                  <th className="px-3 py-3 sm:px-6">Keyword</th>
                  <th className="px-3 py-3 sm:px-6">Status</th>
                  <th className="px-3 py-3 sm:px-6">Created At</th>
                  <th className="px-3 py-3 text-right sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-panel">
                {data?.data?.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-fg-muted">
                      No contents found.
                    </td>
                  </tr>
                ) : (
                  data?.data?.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-hover"
                    >
                      <td className="min-w-[10rem] break-words px-3 py-4 font-medium text-fg sm:px-6">
                        {item.title}
                      </td>
                      <td className="px-3 py-4 sm:px-6">{item.focusKeyword || "-"}</td>
                      <td className="px-3 py-4 sm:px-6">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            item.status === "publish"
                              ? "bg-green-500/15 text-green-800 dark:text-green-400"
                              : "bg-panel-raised text-fg"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-3 py-4 sm:px-6">
                        {new Date(item.createAt).toLocaleDateString()}
                      </td>
                      <td className="px-3 py-4 text-right sm:px-6">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => onEdit(item.id)}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/15 text-blue-600 transition-colors hover:bg-blue-500/20"
                            title="Edit"
                          >
                            <FaEdit />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-red-500/15 text-red-600 transition-colors hover:bg-red-500/20"
                            title="Delete"
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {data?.meta && data.meta.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-fg-muted">
                Showing page {data.meta.page} of {data.meta.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className="min-h-10 rounded border px-3 py-1 text-sm disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  disabled={page === data.meta.totalPages}
                  onClick={() => setPage(page + 1)}
                  className="min-h-10 rounded border px-3 py-1 text-sm disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default IntimateInfoContentList;
