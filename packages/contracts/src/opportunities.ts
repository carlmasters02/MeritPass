import { z } from 'zod';
import { SafeText } from './common';
import { EmploymentType, OpportunityStatus, RoleFamily, WorkStyle } from './enums';

// §17.4 / API 7–10.
export const CreateOpportunityInput = z
  .object({
    title: SafeText(160).pipe(z.string().trim().min(2)),
    employmentType: EmploymentType,
    roleFamily: RoleFamily,
    department: SafeText(120).optional(),
    locationText: SafeText(160).optional(),
    workStyle: WorkStyle.optional(),
    compensationText: SafeText(300).optional(),
    conditionsText: SafeText(2000).optional(),
    descriptionRaw: z.string().min(200).max(20000),
  })
  .strict();
export type CreateOpportunityInput = z.infer<typeof CreateOpportunityInput>;

export const UpdateOpportunityInput = CreateOpportunityInput.partial()
  .extend({ expectedUpdatedAt: z.string().min(10).max(40) })
  .strict();
export type UpdateOpportunityInput = z.infer<typeof UpdateOpportunityInput>;

export const ListOpportunitiesQuery = z.object({ status: OpportunityStatus.optional() }).strict();

export const CreateShareLinkInput = z.object({ expiresInDays: z.number().int().min(1).max(180).optional() }).strict();
