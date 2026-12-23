export const accountListsRole = [
  {
    value: "admin",
    label: "admin",
  },
  {
    value: "manager",
    label: "manager",
  },
  {
    value: "partner",
    label: "partner",
  },
];

/**
 * Editing also offers staff. Creating does not: a new staff member is added in
 * Rota → Staff, which creates the account together with its rota profile.
 */
export const editAccountListsRole = [
  ...accountListsRole,
  {
    value: "staff",
    label: "staff",
  },
];
