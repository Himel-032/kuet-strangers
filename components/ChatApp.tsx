"use client";

import { ChatView } from "@/components/ChatView";
import { ConfigNotice } from "@/components/ConfigNotice";
import { LandingView } from "@/components/LandingView";
import { useAnonymousChat } from "@/hooks/useAnonymousChat";
import { isBrowserEnvConfigured } from "@/lib/env";

interface ChatAppProps {
  serverConfigured: boolean;
  missingKeys: string[];
}

export function ChatApp({ serverConfigured, missingKeys }: ChatAppProps) {
  const chat = useAnonymousChat();
  const browserConfigured = isBrowserEnvConfigured();

  if (!serverConfigured || !browserConfigured) {
    return <ConfigNotice missingKeys={missingKeys} />;
  }

  if (chat.status === "idle") {
    return (
      <LandingView
        clientId={chat.clientId}
        gender={chat.gender}
        preference={chat.preference}
        campusVerified={chat.campusVerified}
        isOnline={chat.isOnline}
        onSelectGender={chat.setGender}
        onSelectPreference={chat.setPreference}
        onMarkCampusVerified={chat.markCampusVerified}
        onStartChat={chat.startChat}
      />
    );
  }

  return (
    <ChatView
      key={chat.roomId ?? "lobby"}
      status={chat.status}
      clientId={chat.clientId}
      preference={chat.preference}
      partnerId={chat.partnerId}
      partnerGender={chat.partnerGender}
      roomId={chat.roomId}
      messages={chat.messages}
      reportableMessages={chat.reportableMessages}
      isPartnerTyping={chat.isPartnerTyping}
      isConfirmingNext={chat.isConfirmingNext}
      isOnline={chat.isOnline}
      showSlowPreferencePrompt={chat.showSlowPreferencePrompt}
      errorMessage={chat.errorMessage}
      onSendMessage={chat.sendMessage}
      onNotifyTyping={chat.notifyTyping}
      onRequestNext={chat.requestNext}
      onForceNextChat={chat.forceNextChat}
      onStopChat={chat.stopChat}
      onSwitchToAnyone={chat.switchToAnyone}
      onDismissSlowPreferencePrompt={chat.dismissSlowPreferencePrompt}
    />
  );
}
