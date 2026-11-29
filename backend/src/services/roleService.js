import Role from "../model/roles.model.js";

const defaultRoles = [
  {
    name: "Student",
    level: 0,
    permissions: {
      canCreateEvents: false,
      canEditEvents: false,
      canDeleteEvents: false,
      canManageAttendees: false,
      canAddMembers: false,
      canAddAdmins: false,
    },
  },
  {
    name: "ClubAdmin",
    level: 1,
    permissions: {
      canCreateEvents: true,
      canEditEvents: true,
      canDeleteEvents: true,
      canManageAttendees: true,
      canAddMembers: true,
      canAddAdmins: true,
    },
  },
];

export const ensureDefaultRoles = async () => {
  const now = new Date();
  await Role.bulkWrite(
    defaultRoles.map((role) => ({
      updateOne: {
        filter: { level: role.level },
        update: {
          $set: { ...role, updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        upsert: true,
      },
    }))
  );

  return Role.find({ level: { $in: defaultRoles.map((role) => role.level) } })
    .sort({ level: 1 });
};
