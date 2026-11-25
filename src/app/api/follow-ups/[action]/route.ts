import { getService } from '@/server/auth/service';
import { reply, readFields, withinLimit, RequestSizeError } from '@/server/auth/http';
import { WorkspaceError } from '@/server/workspace/access';
import { id } from '@/server/leads/validation';
import {
  createTask,
  listTasks,
  getTask,
  updateTask,
  cancelTask,
} from '@/server/notifications/tasks';
import {
  getAutomationSettings,
  updateAutomationSettings,
} from '@/server/notifications/automation';

type Context = { params: Promise<{ action: string }> };

function failure(e: unknown) {
  if (e instanceof WorkspaceError) return reply(e.status, { message: e.message });
  if (e instanceof RequestSizeError) return reply(413, { message: 'Request too large.' });
  if (e instanceof SyntaxError) return reply(400, { message: 'Invalid request.' });
  console.error(JSON.stringify({ event: 'follow_up.request_failed' }));
  return reply(503, { message: 'Follow-up service temporarily unavailable.' });
}

export async function GET(request: Request, { params }: Context) {
  try {
    const session = await getService().auth.api.getSession({ headers: request.headers });
    if (!session) return reply(401, { message: 'Sign in to continue.' });

    const { action } = await params;
    const query = new URL(request.url).searchParams;
    const workspaceId = id(query.get('workspaceId'));
    const userId = session.user.id;

    if (action === 'tasks') {
      const leadId = query.get('leadId') ? id(query.get('leadId')) : undefined;
      const statusParam = query.get('status');
      const status =
        statusParam === 'PENDING' || statusParam === 'COMPLETED' || statusParam === 'CANCELLED'
          ? statusParam
          : undefined;
      const assignedToUserId = query.get('assignedToUserId') || undefined;
      const limit = query.get('limit') ? Number(query.get('limit')) : undefined;

      const tasks = await listTasks(userId, workspaceId, {
        leadId,
        status,
        assignedToUserId,
        limit,
      });
      return reply(200, { tasks });
    }

    if (action === 'task') {
      const taskId = id(query.get('taskId') ?? query.get('id'));
      const task = await getTask(userId, workspaceId, taskId);
      return reply(200, { task });
    }

    if (action === 'automation') {
      const settings = await getAutomationSettings(userId, workspaceId);
      return reply(200, { settings });
    }

    return reply(404, {});
  } catch (e) {
    return failure(e);
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { auth, origin } = getService();
    const { action } = await params;

    if (!['create', 'update', 'cancel', 'automation'].includes(action)) {
      return reply(404, {});
    }

    if (request.headers.get('origin') !== origin) {
      return reply(403, { message: 'Request origin rejected.' });
    }

    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return reply(401, { message: 'Sign in to continue.' });

    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
      return reply(415, {});
    }

    let input: Record<string, unknown>;
    try {
      input = await readFields(request, 8192);
    } catch (e) {
      return reply(e instanceof RequestSizeError ? 413 : 400, { message: 'Invalid request.' });
    }

    const { workspaceId: rawWs, ...fields } = input;
    const workspaceId = id(rawWs);

    if (!(await withinLimit('follow-ups-' + action, session.user.id, 60))) {
      return reply(429, { message: 'Too many requests. Try again shortly.' });
    }

    if (action === 'create') {
      const task = await createTask(session.user.id, workspaceId, {
        leadId: id(fields.leadId),
        title: String(fields.title ?? ''),
        dueAt: fields.dueAt as string | Date,
        notes: fields.notes !== undefined ? String(fields.notes) : undefined,
        assignedToUserId: fields.assignedToUserId ? String(fields.assignedToUserId) : undefined,
      });
      return reply(201, { task });
    }

    if (action === 'update') {
      const taskId = id(fields.taskId ?? fields.id);
      const version = Number(fields.version);
      const task = await updateTask(session.user.id, workspaceId, taskId, {
        version,
        title: fields.title !== undefined ? String(fields.title) : undefined,
        dueAt: fields.dueAt !== undefined ? (fields.dueAt as string | Date) : undefined,
        notes: fields.notes !== undefined ? String(fields.notes) : undefined,
        status: fields.status as 'PENDING' | 'COMPLETED' | 'CANCELLED' | undefined,
        assignedToUserId: fields.assignedToUserId ? String(fields.assignedToUserId) : undefined,
      });
      return reply(200, { task });
    }

    if (action === 'cancel') {
      const taskId = id(fields.taskId ?? fields.id);
      const version = Number(fields.version);
      const task = await cancelTask(session.user.id, workspaceId, taskId, version);
      return reply(200, { task });
    }

    if (action === 'automation') {
      const settings = await updateAutomationSettings(session.user.id, workspaceId, {
        enabled: fields.enabled !== undefined ? Boolean(fields.enabled) : undefined,
        uncontactedDelayHours:
          fields.uncontactedDelayHours !== undefined
            ? Number(fields.uncontactedDelayHours)
            : undefined,
        upcomingNoticeHours:
          fields.upcomingNoticeHours !== undefined ? Number(fields.upcomingNoticeHours) : undefined,
        overdueReminderEnabled:
          fields.overdueReminderEnabled !== undefined
            ? Boolean(fields.overdueReminderEnabled)
            : undefined,
        escalationDelayHours:
          fields.escalationDelayHours === null
            ? null
            : fields.escalationDelayHours !== undefined
              ? Number(fields.escalationDelayHours)
              : undefined,
        escalateToRole: fields.escalateToRole as 'OWNER' | 'ADMIN' | undefined,
        version: fields.version !== undefined ? Number(fields.version) : undefined,
      });
      return reply(200, { settings });
    }

    return reply(404, {});
  } catch (e) {
    return failure(e);
  }
}
