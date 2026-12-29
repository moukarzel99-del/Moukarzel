/** Remembers which project is open in the navbar. Which projects a person may see is checked in the database. */
export const PROJECT_COOKIE = "project";

export const projectCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
} as const;
