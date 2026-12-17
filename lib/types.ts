export type SelectableGender = "male" | "female";

export type Gender = SelectableGender | "unspecified";

export type Preference = "any" | "male" | "female";

export type ReportReason =
  | "harassment"
  | "explicit"
  | "spam"
  | "doxxing"
  | "other";

export type ChatStatus =
  | "idle"
  | "subscribing"
  | "searching"
  | "connecting_room"
  | "chatting"
  | "partner_left"
  | "error";

export type MessageSender = "me" | "stranger";

export interface ChatMessage {
  id: string;
  sender: MessageSender;
  text: string;
  timestamp: number;
}

export interface ReportTranscriptEntry {
  sender: MessageSender;
  text: string;
  timestamp: number;
}

export interface EphemeralSession {
  clientId: string;
  gender: Gender;
  preference: Preference;
  campusVerified: boolean;
}

export type NonMatchedStatus = "waiting" | "already_matched" | "retry";

export type MatchApiResponse =
  | {
      matched: true;
      status: "matched";
      roomId: string;
      partnerId: string;
      partnerGender: Gender;
    }
  | {
      matched: false;
      status: NonMatchedStatus;
    };

export interface SignalMatchedPayload {
  roomId: string;
  partnerId: string;
  partnerGender: Gender;
}

export interface RoomHandshakePayload {
  senderId: string;
  gender: Gender;
}

export interface RoomMessagePayload {
  id: string;
  senderId: string;
  text: string;
  timestamp: number;
}

export interface RoomPeerEventPayload {
  senderId: string;
}
