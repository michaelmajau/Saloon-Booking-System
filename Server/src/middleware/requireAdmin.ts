import { requireBusinessRole } from "./requireBusiness.js";

// Always mounted after requireAuth and requireBusiness.
export const requireAdmin = requireBusinessRole("owner", "admin");
