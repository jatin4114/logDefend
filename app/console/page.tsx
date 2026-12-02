import type { Metadata } from "next";
import { Console } from "@/components/console/console";

export const metadata: Metadata = { title: "Console | LogDefend.AI" };

export default function ConsolePage() {
  return <Console />;
}
