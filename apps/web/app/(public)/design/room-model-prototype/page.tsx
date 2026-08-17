import type { Metadata } from "next";

import { RoomModelPrototype } from "./RoomModelPrototype";

export const metadata: Metadata = {
  title: "Room model prototype",
  description:
    "A throwaway prototype comparing ways shared activity could help people meet at Buffalo Projects.",
  robots: { index: false, follow: false },
};

export default function RoomModelPrototypePage() {
  return <RoomModelPrototype />;
}
