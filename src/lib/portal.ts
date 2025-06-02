/** Client-safe portal routing helpers. */

/** The portal home for a given role. */
export function portalHome(role: string): string {
  switch (role) {
    case "TUTOR":
      return "/tutor";
    case "PARENT":
      return "/parent";
    case "ADMIN":
      return "/admin";
    default:
      return "/student";
  }
}
