import { useState } from "react";
import RotaTabs from "../../components/rota/RotaTabs";
import JobRoleList from "../../components/rota/staff/JobRoleList";
import LocationList from "../../components/rota/staff/LocationList";
import StaffForm from "../../components/rota/staff/StaffForm";
import StaffTable, { isFullItem } from "../../components/rota/staff/StaffTable";
import { ghostBtn, primaryBtn } from "../../components/rota/staff/notify";
import DashboardLayout from "../../layouts/dashboardLayout";
import type { RotaMe, StaffListItem, User } from "../../models";
import {
  useRotaJobRoles,
  useRotaLocations,
  useRotaMe,
  useRotaStaff,
} from "../../react-query/rota";
import { getRotaServerSideProps } from "../../utils/rota/serverGuard";

export const getServerSideProps = getRotaServerSideProps("manager");

type Props = { user: User; me: RotaMe | null };
type Section = "people" | "locations" | "roles";
type Editing = { mode: "create" } | { mode: "edit"; item: StaffListItem } | null;

const SECTIONS: { id: Section; label: string }[] = [
  { id: "people", label: "People" },
  { id: "locations", label: "Locations" },
  { id: "roles", label: "Job roles" },
];

function StaffPage({ user, me: serverMe }: Props) {
  const meQuery = useRotaMe();
  const me = meQuery.data ?? serverMe;
  const isAdmin = user.role === "admin" || !!me?.isRotaAdmin || me?.level === "admin";

  const [section, setSection] = useState<Section>("people");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const archived = isAdmin && showArchived;

  const staff = useRotaStaff(undefined, archived);
  const locations = useRotaLocations({ includeArchived: archived });
  const roles = useRotaJobRoles({ includeArchived: archived });

  const items = (staff.data ?? []).filter(isFullItem);
  // Form choices are only ever non-archived places and roles (/rota/me).
  const formLocations = me?.locations ?? [];
  const formRoles = me?.jobRoles ?? [];
  const panelError = staff.error || locations.error || roles.error;

  return (
    <DashboardLayout user={user}>
      <div className="flex w-full max-w-7xl flex-col gap-4 text-fg">
        <RotaTabs />
        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <header className="flex flex-col gap-3 border-b border-line px-5 py-4 md:flex-row md:items-center md:justify-between">
            <div role="tablist" aria-label="Staff sections" className="flex gap-1">
              {SECTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={section === s.id}
                  onClick={() => setSection(s.id)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    section === s.id
                      ? "bg-main-color/15 text-main-color"
                      : "text-fg-muted hover:bg-hover hover:text-fg"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              {isAdmin && (
                <label className="inline-flex items-center gap-2 text-sm text-fg-muted">
                  <input
                    type="checkbox"
                    className="accent-main-color"
                    checked={showArchived}
                    onChange={(e) => setShowArchived(e.target.checked)}
                  />
                  Show archived
                </label>
              )}
              {isAdmin && section === "people" && (
                <button
                  type="button"
                  className={primaryBtn}
                  onClick={() => setEditing({ mode: "create" })}
                >
                  Add person
                </button>
              )}
            </div>
          </header>

          {panelError && (
            <div role="alert" className="flex items-center justify-between gap-3 px-5 py-3 text-sm text-rose-500">
              <span>Could not load this page. Please try again.</span>
              <button
                type="button"
                className={ghostBtn}
                onClick={() => {
                  staff.refetch();
                  locations.refetch();
                  roles.refetch();
                }}
              >
                Retry
              </button>
            </div>
          )}

          {section === "people" && (
            <StaffTable
              items={items}
              locations={locations.data ?? []}
              jobRoles={roles.data ?? []}
              isAdmin={isAdmin}
              viewerProfileId={me?.profile?.id}
              isLoading={staff.isLoading}
              onEdit={(item) => setEditing({ mode: "edit", item })}
            />
          )}
          {section === "locations" && (
            <LocationList
              locations={locations.data ?? []}
              isLoading={locations.isLoading}
              canEdit={isAdmin}
            />
          )}
          {section === "roles" && (
            <JobRoleList
              jobRoles={roles.data ?? []}
              isLoading={roles.isLoading}
              canEdit={isAdmin}
            />
          )}
        </div>
      </div>

      {editing && (
        <StaffForm
          key={editing.mode === "edit" ? editing.item.profile.id : "new"}
          mode={editing.mode}
          item={editing.mode === "edit" ? editing.item : undefined}
          isAdmin={isAdmin}
          locations={formLocations}
          jobRoles={formRoles}
          onClose={() => setEditing(null)}
        />
      )}
    </DashboardLayout>
  );
}

export default StaffPage;
