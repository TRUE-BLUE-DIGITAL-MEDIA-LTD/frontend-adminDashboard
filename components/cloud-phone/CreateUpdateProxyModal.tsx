import React, { useEffect, useState } from "react";
import {
  CreateProxyDto,
  ProxyItem,
  UpdateProxyDto,
} from "../../models/cloud-phone.model";
import { useCreateProxy, useUpdateProxy } from "../../react-query/cloud-phone";
import { ModalOverlay } from "../ui/modalOverlay";

interface CreateUpdateProxyModalProps {
  isOpen: boolean;
  onClose: () => void;
  proxyToEdit?: ProxyItem | null;
}

const CreateUpdateProxyModal: React.FC<CreateUpdateProxyModalProps> = ({
  isOpen,
  onClose,
  proxyToEdit,
}) => {
  const [scheme, setScheme] = useState("socks5");
  const [server, setServer] = useState("");
  const [port, setPort] = useState<number | "">("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const { mutate: createProxy, isPending: isCreating } = useCreateProxy();
  const { mutate: updateProxy, isPending: isUpdating } = useUpdateProxy();

  useEffect(() => {
    if (proxyToEdit) {
      setScheme(proxyToEdit.scheme);
      setServer(proxyToEdit.server);
      setPort(proxyToEdit.port);
      setUsername(proxyToEdit.username || "");
      setPassword(proxyToEdit.password || "");
    } else {
      resetForm();
    }
  }, [proxyToEdit, isOpen]);

  const resetForm = () => {
    setScheme("socks5");
    setServer("");
    setPort("");
    setUsername("");
    setPassword("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!server || port === "") return;

    if (proxyToEdit) {
      const dto: UpdateProxyDto = {
        id: proxyToEdit.id,
        scheme,
        server,
        port: Number(port),
        username: username || undefined,
        password: password || undefined,
      };
      updateProxy(dto, {
        onSuccess: () => {
          onClose();
          resetForm();
        },
      });
    } else {
      const dto: CreateProxyDto = {
        scheme,
        server,
        port: Number(port),
        username: username || undefined,
        password: password || undefined,
      };
      createProxy(dto, {
        onSuccess: () => {
          onClose();
          resetForm();
        },
      });
    }
  };

  if (!isOpen) return null;

  const isPending = isCreating || isUpdating;

  return (
    <ModalOverlay onClose={onClose} closeOnEscape={!isPending} className="z-[60] flex items-center justify-center bg-surface bg-opacity-50 p-3">
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-panel p-4 shadow-lg sm:p-6">
        <h2 className="mb-4 text-xl font-bold text-fg">
          {proxyToEdit ? "Update Proxy" : "Create Proxy"}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-fg-muted dark:text-fg-subtle">
              Scheme
            </label>
            <select
              value={scheme}
              onChange={(e) => setScheme(e.target.value)}
              className="mt-1 block min-h-10 w-full rounded-md border border-line px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-line-strong"
            >
              <option value="socks5">socks5</option>
              <option value="http">http</option>
              <option value="https">https</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-fg-muted dark:text-fg-subtle">
              Server
            </label>
            <input
              type="text"
              required
              value={server}
              onChange={(e) => setServer(e.target.value)}
              placeholder="127.0.0.1"
              className="mt-1 block min-h-10 w-full rounded-md border border-line px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-line-strong"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-fg-muted dark:text-fg-subtle">
              Port
            </label>
            <input
              type="number"
              required
              value={port}
              onChange={(e) => setPort(Number(e.target.value))}
              placeholder="8080"
              className="mt-1 block min-h-10 w-full rounded-md border border-line px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-line-strong"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-fg-muted dark:text-fg-subtle">
              Username (Optional)
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 block min-h-10 w-full rounded-md border border-line px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-line-strong"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-fg-muted dark:text-fg-subtle">
              Password (Optional)
            </label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block min-h-10 w-full rounded-md border border-line px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-line-strong"
            />
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-md bg-panel-raised min-h-10 px-4 py-2 text-sm font-medium text-fg-muted hover:bg-hover focus:outline-none dark:text-fg-subtle"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-md bg-blue-600 min-h-10 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none disabled:opacity-50"
            >
              {isPending ? "Saving..." : proxyToEdit ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
};

export default CreateUpdateProxyModal;
