import { ensureDefaultRoles } from "../services/roleService.js";

export const seedRoles = async (req, res) => {
  try {
    const roles = await ensureDefaultRoles();
    res.status(200).json(roles);
  } catch (error) {
    console.error("Failed to seed roles:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};