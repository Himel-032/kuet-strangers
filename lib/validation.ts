import { z } from "zod";
import { CHAT_LIMITS } from "@/lib/config";

export const genderSchema = z.enum(["male", "female", "unspecified"]);

export const preferenceSchema = z.enum(["any", "male", "female"]);

export const reportReasonSchema = z.enum([
  "harassment",
  "explicit",
  "spam",
  "doxxing",
  "other",
]);

export const uuidSchema = z.uuid();

export const matchRequestSchema = z.object({
  clientId: uuidSchema,
  gender: genderSchema
    .nullable()
    .optional()
    .transform((val) => val ?? "unspecified"),
  preference: preferenceSchema.optional().default("any"),
  lastPartnerId: uuidSchema.nullable().optional().default(null),
  isHeartbeat: z.boolean().optional().default(false),
});

export const leaveRequestSchema = z.object({
  clientId: uuidSchema,
});

export const reportMessageItemSchema = z.object({
  sender: z.enum(["me", "stranger"]),
  text: z.string().max(CHAT_LIMITS.maxMessageLength),
  timestamp: z.number().finite().nonnegative(),
});

export const reportRequestSchema = z.object({
  reporterId: uuidSchema,
  reportedId: uuidSchema.nullable().optional().default(null),
  roomId: uuidSchema.nullable().optional().default(null),
  reason: reportReasonSchema,
  details: z
    .string()
    .trim()
    .max(CHAT_LIMITS.maxReportDetailsLength)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  messages: z
    .array(reportMessageItemSchema)
    .max(CHAT_LIMITS.maxReportMessages)
    .optional()
    .default([]),
});

// Realtime Broadcast payload validators (defense against malformed peer messages)
export const signalMatchedPayloadSchema = z.object({
  roomId: uuidSchema,
  partnerId: uuidSchema,
  partnerGender: genderSchema,
});

export const roomHandshakePayloadSchema = z.object({
  senderId: uuidSchema,
  gender: genderSchema,
});

export const roomMessagePayloadSchema = z.object({
  id: z.string().min(1).max(64),
  senderId: uuidSchema,
  text: z.string().min(1).max(CHAT_LIMITS.maxMessageLength),
  timestamp: z.number().finite().nonnegative(),
});

export const roomPeerEventPayloadSchema = z.object({
  senderId: uuidSchema,
});
