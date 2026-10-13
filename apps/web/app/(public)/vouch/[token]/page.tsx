"use client";

import { useParams } from "next/navigation";

import { VouchForm } from "./VouchForm";

export default function VouchPage() {
  const { token } = useParams<{ token: string }>();
  return <VouchForm token={token} />;
}
