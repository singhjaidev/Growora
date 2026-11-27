import { and, eq, asc } from 'drizzle-orm';
import { scoped, unavailable, deny } from '../workspace/access.ts';
import {
  customFieldDefinition,
  leadCustomFieldValue,
  type CustomFieldType,
} from './schema.ts';
import { validateRequiredString, validateFieldType } from './validation.ts';

export async function listFieldDefinitions(userId: string, workspaceId: string) {
  return scoped(userId, workspaceId, false, async (tx) => {
    return tx
      .select()
      .from(customFieldDefinition)
      .where(eq(customFieldDefinition.workspaceId, workspaceId))
      .orderBy(asc(customFieldDefinition.name));
  });
}

export async function createFieldDefinition(
  userId: string,
  workspaceId: string,
  payload: {
    name: string;
    key: string;
    fieldType: CustomFieldType;
    options?: string[];
    required?: boolean;
  },
) {
  const name = validateRequiredString(payload.name, 'Field name', 50);
  const keyRaw = validateRequiredString(payload.key, 'Field key', 50);
  const key = keyRaw.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const fieldType = validateFieldType(payload.fieldType);
  const required = Boolean(payload.required);

  return scoped(userId, workspaceId, true, async (tx, _w, role) => {
    if (role === 'MEMBER') {
      deny(403, 'Only admins and owners can create custom field definitions.');
    }

    const [existing] = await tx
      .select({ id: customFieldDefinition.id })
      .from(customFieldDefinition)
      .where(
        and(
          eq(customFieldDefinition.workspaceId, workspaceId),
          eq(customFieldDefinition.key, key),
        ),
      );

    if (existing) {
      throw deny(400, `A field with key "${key}" already exists in this workspace.`);
    }

    const [created] = await tx
      .insert(customFieldDefinition)
      .values({
        workspaceId,
        name,
        key,
        fieldType,
        options: payload.options ?? null,
        required,
      })
      .returning();

    return created;
  });
}

export async function deleteFieldDefinition(
  userId: string,
  workspaceId: string,
  definitionId: string,
) {
  return scoped(userId, workspaceId, true, async (tx, _w, role) => {
    if (role === 'MEMBER') {
      deny(403, 'Only admins and owners can delete custom field definitions.');
    }

    const [deleted] = await tx
      .delete(customFieldDefinition)
      .where(
        and(
          eq(customFieldDefinition.workspaceId, workspaceId),
          eq(customFieldDefinition.id, definitionId),
        ),
      )
      .returning({ id: customFieldDefinition.id });

    if (!deleted) unavailable();
    return { success: true, id: deleted.id };
  });
}

export async function getLeadFieldValues(userId: string, workspaceId: string, leadId: string) {
  return scoped(userId, workspaceId, false, async (tx) => {
    const definitions = await tx
      .select()
      .from(customFieldDefinition)
      .where(eq(customFieldDefinition.workspaceId, workspaceId))
      .orderBy(asc(customFieldDefinition.name));

    const values = await tx
      .select()
      .from(leadCustomFieldValue)
      .where(
        and(
          eq(leadCustomFieldValue.workspaceId, workspaceId),
          eq(leadCustomFieldValue.leadId, leadId),
        ),
      );

    const valueMap = new Map<string, typeof leadCustomFieldValue.$inferSelect>();
    for (const v of values) {
      valueMap.set(v.fieldDefinitionId, v);
    }

    return definitions.map((def) => {
      const val = valueMap.get(def.id);
      let resolvedValue: unknown = null;
      if (val) {
        if (def.fieldType === 'TEXT' || def.fieldType === 'SELECT') {
          resolvedValue = val.valueText;
        } else if (def.fieldType === 'NUMBER') {
          resolvedValue = val.valueNumber;
        } else if (def.fieldType === 'DATE') {
          resolvedValue = val.valueDate;
        } else if (def.fieldType === 'BOOLEAN') {
          resolvedValue = val.valueBoolean;
        } else if (def.fieldType === 'MULTI_SELECT') {
          resolvedValue = val.valueJson;
        }
      }
      return {
        definition: def,
        value: resolvedValue,
      };
    });
  });
}

export async function setLeadFieldValues(
  userId: string,
  workspaceId: string,
  leadId: string,
  values: Record<string, unknown>, // definitionId or key -> value
) {
  return scoped(userId, workspaceId, true, async (tx) => {
    const definitions = await tx
      .select()
      .from(customFieldDefinition)
      .where(eq(customFieldDefinition.workspaceId, workspaceId));

    for (const def of definitions) {
      const inputVal = values[def.id] ?? values[def.key];
      if (inputVal === undefined) continue;

      let valueText: string | null = null;
      let valueNumber: string | null = null;
      let valueDate: Date | null = null;
      let valueBoolean: boolean | null = null;
      let valueJson: unknown = null;

      if (def.fieldType === 'TEXT' || def.fieldType === 'SELECT') {
        valueText = inputVal !== null ? String(inputVal) : null;
      } else if (def.fieldType === 'NUMBER') {
        valueNumber = inputVal !== null ? String(inputVal) : null;
      } else if (def.fieldType === 'DATE') {
        valueDate = inputVal ? new Date(String(inputVal)) : null;
      } else if (def.fieldType === 'BOOLEAN') {
        valueBoolean = Boolean(inputVal);
      } else if (def.fieldType === 'MULTI_SELECT') {
        valueJson = Array.isArray(inputVal) ? inputVal : null;
      }

      // Upsert
      await tx
        .insert(leadCustomFieldValue)
        .values({
          workspaceId,
          leadId,
          fieldDefinitionId: def.id,
          valueText,
          valueNumber,
          valueDate,
          valueBoolean,
          valueJson,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            leadCustomFieldValue.workspaceId,
            leadCustomFieldValue.leadId,
            leadCustomFieldValue.fieldDefinitionId,
          ],
          set: {
            valueText,
            valueNumber,
            valueDate,
            valueBoolean,
            valueJson,
            updatedAt: new Date(),
          },
        });
    }

    return { success: true };
  });
}
