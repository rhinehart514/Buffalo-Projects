"use client";

import { useParams } from "next/navigation";

import { TakeBack } from "./TakeBack";

export default function TakeBackPage() {
  const { secret } = useParams<{ secret: string }>();
  return <TakeBack secret={secret} />;
}
