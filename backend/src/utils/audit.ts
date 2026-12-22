import { AuditLog } from '../models';
import { Types } from 'mongoose';

interface AuditEntry {
  orgId: Types.ObjectId;
  userId: Types.ObjectId;
  entityType: string;
  entityId: Types.ObjectId;
  action: string;
  changes?: Record<string, { from?: unknown; to?: unknown }>;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

/**
 * Create an immutable audit log entry.
 */
export async function createAuditLog(entry: AuditEntry): Promise<void> {
  try {
    await AuditLog.create({
      orgId: entry.orgId,
      userId: entry.userId,
      entityType: entry.entityType,
      entityId: entry.entityId,
      action: entry.action,
      changes: entry.changes || {},
      metadata: entry.metadata,
      ipAddress: entry.ipAddress,
    });
  } catch (error) {
    // Log but don't throw — audit failures shouldn't break business operations
    console.error('Failed to create audit log:', error);
  }
}

/**
 * Build a changes object comparing old and new values.
 */
export function buildChanges(
  oldDoc: Record<string, unknown>,
  newDoc: Record<string, unknown>,
  fields: string[]
): Record<string, { from?: unknown; to?: unknown }> {
  const changes: Record<string, { from?: unknown; to?: unknown }> = {};
  for (const field of fields) {
    const oldVal = oldDoc[field];
    const newVal = newDoc[field];
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      changes[field] = { from: oldVal, to: newVal };
    }
  }
  return changes;
}
