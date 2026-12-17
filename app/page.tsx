import { ChatApp } from "@/components/ChatApp";
import { getServerConfigStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const { configured, missingKeys } = getServerConfigStatus();

  return (
    <ChatApp serverConfigured={configured} missingKeys={missingKeys} />
  );
}
