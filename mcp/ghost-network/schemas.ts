// mcp/ghost-network/schemas.ts
import { z } from "zod";
import { OUTCOMES, PLAN_TYPES, type Outcome, type PlanType } from "../../src/domain/types";

export const STATUSES = [
  "uncalled",
  "haunting",
  "alive",
  "ghost",
  "phantom",
  "imposter",
] as const;

export const SearchProvidersSchema = z.object({
  presetId: z.string().min(1),
  state: z.string().length(2),
  city: z.string().min(1).optional(),
  zip: z
    .string()
    .regex(/^\d{5}(\d{4})?$/)
    .optional(),
  lastName: z.string().min(1).optional(),
});

export const GetProviderSchema = z.object({
  npi: z.string().regex(/^\d{10}$/),
});

export const AttemptSchema = z.object({
  id: z.string(),
  at: z.string(),
  outcome: z.enum(OUTCOMES as [Outcome, ...Outcome[]]),
  note: z.string(),
});

export const DeriveStatusSchema = z.object({
  attempts: z.array(AttemptSchema),
});

export const GhostRateSchema = z.object({
  statuses: z.array(z.enum(STATUSES)),
});

export const NextBusinessDaySchema = z.object({
  isoDate: z.string(),
});

const AddressSchema = z.object({
  line1: z.string(),
  line2: z.string().nullable(),
  city: z.string(),
  state: z.string(),
  zip: z.string(),
});

const ProviderSchema = z.object({
  npi: z.string(),
  kind: z.enum(["individual", "organization"]),
  name: z.string(),
  credential: z.string().nullable(),
  specialty: z.string(),
  address: AddressSchema.nullable(),
  phone: z.string().nullable(),
  fax: z.string().nullable(),
});

const EvidenceItemSchema = z.object({
  provider: ProviderSchema,
  status: z.enum(STATUSES),
  attempts: z.array(AttemptSchema),
});

export const DraftLetterSchema = z.object({
  kind: z.enum([
    "network_status",
    "cost_sharing",
    "state_complaint",
    "evidence_complaint",
  ]),
  context: z.object({
    patientName: z.string(),
    planName: z.string(),
    planAddress: z.string().optional(),
    planType: z.enum(PLAN_TYPES as [PlanType, ...PlanType[]]),
    stateCode: z.string(),
    inquiryDate: z.string(),
    relianceDate: z.string().optional(),
    provider: ProviderSchema.optional(),
    shownStatus: z.string().optional(),
    evidence: z.array(EvidenceItemSchema),
    ghostRate: z.number().nullable(),
  }),
});
