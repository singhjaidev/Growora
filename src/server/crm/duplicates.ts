import { and, eq, isNull, desc } from 'drizzle-orm';
import { scoped, unavailable, deny, record } from '../workspace/access.ts';
import { lead, leadActivity } from '../leads/schema.ts';
import { crmNote, leadTag, leadCustomFieldValue } from './schema.ts';
import { followUpTask } from '../notifications/schema.ts';
import { normalizeEmail, normalizePhone } from './validation.ts';

export interface DuplicateCluster {
  clusterKey: string;
  matchType: 'EMAIL' | 'PHONE' | 'NAME_DOMAIN';
  confidenceScore: number;
  reason: string;
  leads: Array<{
    id: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    subject: string;
    status: string;
    createdAt: Date;
  }>;
}

export async function findDuplicates(
  userId: string,
  workspaceId: string,
): Promise<DuplicateCluster[]> {
  return scoped(userId, workspaceId, false, async (tx) => {
    // Only search active leads (not already merged)
    const rows = await tx
      .select({
        id: lead.id,
        customerName: lead.customerName,
        customerEmail: lead.customerEmail,
        customerPhone: lead.customerPhone,
        subject: lead.subject,
        status: lead.status,
        createdAt: lead.createdAt,
      })
      .from(lead)
      .where(and(eq(lead.workspaceId, workspaceId), isNull(lead.mergedIntoLeadId)))
      .orderBy(desc(lead.createdAt));

    const emailGroups = new Map<string, typeof rows>();
    const phoneGroups = new Map<string, typeof rows>();

    for (const r of rows) {
      const e = normalizeEmail(r.customerEmail);
      if (e) {
        const arr = emailGroups.get(e) ?? [];
        arr.push(r);
        emailGroups.set(e, arr);
      }

      const p = normalizePhone(r.customerPhone);
      if (p && p.length >= 7) {
        const arr = phoneGroups.get(p) ?? [];
        arr.push(r);
        phoneGroups.set(p, arr);
      }
    }

    const clusters: DuplicateCluster[] = [];
    const seenLeadPairs = new Set<string>();

    // 1. Exact Email Collisions (Confidence: 100)
    for (const [emailKey, group] of emailGroups.entries()) {
      if (group.length > 1) {
        clusters.push({
          clusterKey: `email:${emailKey}`,
          matchType: 'EMAIL',
          confidenceScore: 100,
          reason: `Exact email match: ${emailKey}`,
          leads: group,
        });

        for (let i = 0; i < group.length; i++) {
          for (let j = i + 1; j < group.length; j++) {
            const pairKey = [group[i].id, group[j].id].sort().join(':');
            seenLeadPairs.add(pairKey);
          }
        }
      }
    }

    // 2. Exact Phone Collisions (Confidence: 90)
    for (const [phoneKey, group] of phoneGroups.entries()) {
      if (group.length > 1) {
        // Filter out pairs already in email clusters
        const unclustered = group.filter((item, idx) => {
          const others = group.filter((_, i) => i !== idx);
          return others.some((o) => !seenLeadPairs.has([item.id, o.id].sort().join(':')));
        });

        if (unclustered.length > 1) {
          clusters.push({
            clusterKey: `phone:${phoneKey}`,
            matchType: 'PHONE',
            confidenceScore: 90,
            reason: `Exact phone match: ${phoneKey}`,
            leads: group,
          });
        }
      }
    }

    return clusters;
  });
}

export async function mergeLeads(
  userId: string,
  workspaceId: string,
  primaryLeadId: string,
  secondaryLeadId: string,
  fieldOverrides?: {
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
  },
) {
  if (primaryLeadId === secondaryLeadId) {
    throw deny(400, 'Cannot merge a lead into itself.');
  }

  return scoped(userId, workspaceId, true, async (tx) => {
    // 1. Fetch both leads with FOR UPDATE
    const [primary] = await tx
      .select()
      .from(lead)
      .where(and(eq(lead.workspaceId, workspaceId), eq(lead.id, primaryLeadId)))
      .for('update');

    const [secondary] = await tx
      .select()
      .from(lead)
      .where(and(eq(lead.workspaceId, workspaceId), eq(lead.id, secondaryLeadId)))
      .for('update');

    if (!primary || !secondary) unavailable();

    if (primary.mergedIntoLeadId) {
      throw deny(400, 'The primary lead has already been merged into another lead.');
    }
    if (secondary.mergedIntoLeadId) {
      throw deny(400, 'The secondary lead has already been merged into another lead.');
    }

    // 2. Move Notes from secondary to primary
    await tx
      .update(crmNote)
      .set({ leadId: primaryLeadId, updatedAt: new Date() })
      .where(and(eq(crmNote.workspaceId, workspaceId), eq(crmNote.leadId, secondaryLeadId)));

    // 3. Move Follow-up Tasks from secondary to primary
    await tx
      .update(followUpTask)
      .set({ leadId: primaryLeadId, updatedAt: new Date() })
      .where(and(eq(followUpTask.workspaceId, workspaceId), eq(followUpTask.leadId, secondaryLeadId)));

    // 4. Move Tags (preserving uniqueness)
    const secondaryTags = await tx
      .select({ tagId: leadTag.tagId })
      .from(leadTag)
      .where(and(eq(leadTag.workspaceId, workspaceId), eq(leadTag.leadId, secondaryLeadId)));

    for (const t of secondaryTags) {
      await tx
        .insert(leadTag)
        .values({
          workspaceId,
          leadId: primaryLeadId,
          tagId: t.tagId,
        })
        .onConflictDoNothing();
    }

    // 5. Move Custom Field Values (if primary does not have one for definition)
    const primaryValues = await tx
      .select({ fieldDefinitionId: leadCustomFieldValue.fieldDefinitionId })
      .from(leadCustomFieldValue)
      .where(and(eq(leadCustomFieldValue.workspaceId, workspaceId), eq(leadCustomFieldValue.leadId, primaryLeadId)));

    const primaryDefIds = new Set(primaryValues.map((v) => v.fieldDefinitionId));

    const secondaryValues = await tx
      .select()
      .from(leadCustomFieldValue)
      .where(and(eq(leadCustomFieldValue.workspaceId, workspaceId), eq(leadCustomFieldValue.leadId, secondaryLeadId)));

    for (const sv of secondaryValues) {
      if (!primaryDefIds.has(sv.fieldDefinitionId)) {
        await tx
          .insert(leadCustomFieldValue)
          .values({
            workspaceId,
            leadId: primaryLeadId,
            fieldDefinitionId: sv.fieldDefinitionId,
            valueText: sv.valueText,
            valueNumber: sv.valueNumber,
            valueDate: sv.valueDate,
            valueBoolean: sv.valueBoolean,
            valueJson: sv.valueJson,
            updatedAt: new Date(),
          })
          .onConflictDoNothing();
      }
    }

    // 6. Update Primary Lead if overrides provided
    const primaryUpdates: Partial<typeof lead.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (fieldOverrides?.customerName?.trim()) {
      primaryUpdates.customerName = fieldOverrides.customerName.trim();
    }
    if (fieldOverrides?.customerEmail?.trim()) {
      primaryUpdates.customerEmail = fieldOverrides.customerEmail.trim();
    }
    if (fieldOverrides?.customerPhone !== undefined) {
      primaryUpdates.customerPhone = fieldOverrides.customerPhone.trim();
    }

    await tx
      .update(lead)
      .set(primaryUpdates)
      .where(and(eq(lead.workspaceId, workspaceId), eq(lead.id, primaryLeadId)));

    // 7. Mark Secondary Lead as Merged
    await tx
      .update(lead)
      .set({
        mergedIntoLeadId: primaryLeadId,
        mergedAt: new Date(),
        status: 'CLOSED',
        updatedAt: new Date(),
      })
      .where(and(eq(lead.workspaceId, workspaceId), eq(lead.id, secondaryLeadId)));

    // 8. Record Activity on both leads
    await tx.insert(leadActivity).values([
      {
        workspaceId,
        leadId: primaryLeadId,
        actorId: userId,
        action: 'MERGED_INTO',
        before: null,
        after: `Merged secondary lead ${secondaryLeadId} (${secondary.customerName})`,
      },
      {
        workspaceId,
        leadId: secondaryLeadId,
        actorId: userId,
        action: 'MERGED_FROM',
        before: secondaryLeadId,
        after: primaryLeadId,
      },
    ]);

    await record(tx, workspaceId, userId, 'LEAD_MERGED', primaryLeadId);

    return {
      success: true,
      primaryLeadId,
      secondaryLeadId,
    };
  });
}
