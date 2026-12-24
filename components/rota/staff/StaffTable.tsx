import { Fragment, useMemo } from "react";
import Swal from "../../ui/swal";
import type {
  ReducedStaffListItem,
  RotaJobRole,
  RotaLocation,
  RotaLevel,
  StaffListItem,
} from "../../../models";
import { useInviteRotaStaff } from "../../../react-query/rota";
import { formatDays } from "../../../utils/rota/format";
import { ghostBtn, showRotaError, showRotaSuccess } from "./notify";
import { canEditStaff } from "./staffForm.logic";

export function isFullItem(
  i: StaffListItem | ReducedStaffListItem,
): i is StaffListItem {
  return "hasSignedIn" in i && "email" in (i.user as object);
}

const LEVEL_TONE: Record<RotaLevel, string> = {
  admin: "border-purple-500/30 bg-purple-500/10 text-purple-500",
  manager: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  employee: "border-line bg-panel-raised text-fg-muted",
};

const badge = "inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold";

type Group = { key: string; name: string; rows: StaffListItem[] };

export function groupByLocation(
  items: StaffListItem[],
  locations: RotaLocation[],
): Group[] {
  const groups: Group[] = locations.map((l) => ({
    key: l.id,
    name: l.isArchived ? `${l.name} (archived)` : l.name,
    rows: items.filter((i) => i.profile.locationIds.includes(l.id)),
  }));
  const none = items.filter(
    (i) => !i.profile.locationIds.some((id) => locations.some((l) => l.id === id)),
  );
  if (none.length > 0) groups.push({ key: "none", name: "No location", rows: none });
  return groups.filter((g) => g.rows.length > 0);
}

type Props = {
  items: StaffListItem[];
  locations: RotaLocation[];
  jobRoles: RotaJobRole[];
  isAdmin: boolean;
  /** The viewer's own staff profile id, if they have one. */
  viewerProfileId?: string;
  isLoading: boolean;
  onEdit: (item: StaffListItem) => void;
};

function StateCell({ item }: { item: StaffListItem }) {
  if (item.user.role !== "staff") {
    return <span className={`${badge} border-line text-fg-muted`}>Oxyclick account</span>;
  }
  return item.hasSignedIn ? (
    <span className={`${badge} border-emerald-500/30 bg-emerald-500/10 text-emerald-500`}>
      Signed in
    </span>
  ) : (
    <span className={`${badge} border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-500`}>
      Not signed in yet
    </span>
  );
}

export default function StaffTable({
  items,
  locations,
  jobRoles,
  isAdmin,
  viewerProfileId,
  isLoading,
  onEdit,
}: Props) {
  const invite = useInviteRotaStaff();
  const groups = useMemo(() => groupByLocation(items, locations), [items, locations]);

  const sendInvite = async (item: StaffListItem) => {
    const res = await Swal.fire({
      title: "Send invite?",
      text: `An email with a link to set a password will be sent to ${item.user.email}.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Send invite",
    });
    if (!res?.isConfirmed) return;
    try {
      await invite.mutateAsync({ id: item.profile.id });
      showRotaSuccess("Invite sent", item.user.email);
    } catch (err) {
      showRotaError(err);
    }
  };

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-3 p-5" aria-busy="true">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-10 rounded bg-panel-raised" />
        ))}
      </div>
    );
  }
  if (groups.length === 0) {
    return (
      <p className="px-5 py-10 text-center text-sm text-fg-subtle">
        No people to show yet.
      </p>
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          <tr>
            <th className="px-5 py-3">Name</th>
            <th className="px-3 py-3">Email</th>
            <th className="px-3 py-3">Level</th>
            <th className="px-3 py-3">Job roles</th>
            <th className="px-3 py-3">Allowance</th>
            <th className="px-3 py-3">Sign-in</th>
            <th className="px-5 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.key}>
              <tr className="bg-panel-raised">
                <th colSpan={7} className="px-5 py-2 text-xs font-semibold text-fg-muted">
                  {g.name} <span className="font-normal text-fg-subtle">({g.rows.length})</span>
                </th>
              </tr>
              {g.rows.map((item) => {
                const roles = jobRoles.filter((r) => item.profile.jobRoleIds.includes(r.id));
                return (
                  <tr
                    key={`${g.key}-${item.profile.id}`}
                    className="border-b border-line transition hover:bg-hover"
                  >
                    <td className="px-5 py-3 font-medium text-fg">
                      {item.user.name}
                      {item.profile.isArchived && (
                        <span className={`${badge} ml-2 border-line text-fg-subtle`}>Archived</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-fg-muted">{item.user.email}</td>
                    <td className="px-3 py-3">
                      <span className={`${badge} ${LEVEL_TONE[item.profile.level]}`}>
                        {item.profile.level}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-fg-muted">
                      {roles.length > 0 ? (
                        <ul className="flex flex-wrap gap-x-3 gap-y-1">
                          {roles.map((role) => (
                            <li key={role.id} className="inline-flex items-center gap-2">
                              <span
                                aria-hidden
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: role.colour }}
                              />
                              {role.name}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "–"
                      )}
                    </td>
                    <td className="px-3 py-3 text-fg-muted">
                      {formatDays(item.profile.holidayAllowanceDays)}
                    </td>
                    <td className="px-3 py-3">
                      <StateCell item={item} />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        {isAdmin &&
                          !item.profile.isArchived &&
                          item.user.role === "staff" &&
                          !item.hasSignedIn && (
                            <button
                              type="button"
                              className={ghostBtn}
                              disabled={invite.isPending}
                              onClick={() => sendInvite(item)}
                            >
                              Send invite
                            </button>
                          )}
                        {canEditStaff(item.profile, isAdmin, viewerProfileId) && (
                          <button type="button" className={ghostBtn} onClick={() => onEdit(item)}>
                            Edit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
