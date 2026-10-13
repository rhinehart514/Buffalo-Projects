/** What tonight looks like, shared by the open house page and its print sheet. */
export const PRINT_PATH = "/places/469-franklin/open-house-oct-13.pdf";
export const DIRECTIONS_URL =
  "https://www.google.com/maps/dir/?api=1&destination=469+Franklin+St%2C+Buffalo%2C+NY";

export const SCHEDULE = [
  { time: "6:00", text: "Come in, look around, and meet people." },
  {
    time: "6:30",
    text: "Sometime before 7, we’ll take a few minutes to talk about the space.",
  },
  { time: "7:00", text: "Hang out and talk. Stay as long as you like." },
  {
    time: "9:00",
    text: "We wrap up. Starting next Tuesday, it’s a work night. Bring a project or an idea.",
  },
] as const;

export const LEGEND = [
  { mark: "park", text: "Park on Franklin. Street parking is free." },
  { mark: "accessible", text: "Accessible spot across the street" },
  { mark: "door", text: "Front door on Franklin" },
] as const;
