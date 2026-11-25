import { getService } from '@/server/auth/service';
import { reply, readFields, withinLimit, RequestSizeError } from '@/server/auth/http';
import { WorkspaceError } from '@/server/workspace/access';
import { id } from '@/server/leads/validation';
import type { NotificationEvent } from '@/server/notifications/schema';
import {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  getPreferences,
  updatePreferences,
} from '@/server/notifications/service';

type Context = { params: Promise<{ action: string }> };

function failure(e: unknown) {
  if (e instanceof WorkspaceError) return reply(e.status, { message: e.message });
  if (e instanceof RequestSizeError) return reply(413, { message: 'Request too large.' });
  if (e instanceof SyntaxError) return reply(400, { message: 'Invalid request.' });
  console.error(JSON.stringify({ event: 'notification.request_failed' }));
  return reply(503, { message: 'Notification service temporarily unavailable.' });
}

export async function GET(request: Request, { params }: Context) {
  try {
    const session = await getService().auth.api.getSession({ headers: request.headers });
    if (!session) return reply(401, { message: 'Sign in to continue.' });

    const { action } = await params;
    const query = new URL(request.url).searchParams;
    const workspaceId = id(query.get('workspaceId'));
    const userId = session.user.id;

    if (action === 'list') {
      const page = query.get('page') ? Number(query.get('page')) : undefined;
      const limit = query.get('limit') ? Number(query.get('limit')) : undefined;
      const unreadOnly = query.get('unreadOnly') === 'true';
      return reply(200, await listNotifications(userId, workspaceId, { page, limit, unreadOnly }));
    }

    if (action === 'unread-count') {
      return reply(200, { unreadCount: await getUnreadCount(userId, workspaceId) });
    }

    if (action === 'preferences') {
      return reply(200, { preferences: await getPreferences(userId, workspaceId) });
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

    if (!['read', 'read-all', 'preferences'].includes(action)) {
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

    if (!(await withinLimit('notifications-' + action, session.user.id, 120))) {
      return reply(429, { message: 'Too many requests. Try again shortly.' });
    }

    if (action === 'read') {
      const notificationId = id(fields.id ?? fields.notificationId);
      const success = await markAsRead(session.user.id, workspaceId, notificationId);
      return reply(200, { ok: success });
    }

    if (action === 'read-all') {
      const count = await markAllAsRead(session.user.id, workspaceId);
      return reply(200, { ok: true, marked: count });
    }

    if (action === 'preferences') {
      const prefs = Array.isArray(fields.preferences) ? fields.preferences : [];
      await updatePreferences(
        session.user.id,
        workspaceId,
        prefs as Array<{
          eventType: NotificationEvent;
          channel: 'IN_APP' | 'EMAIL';
          enabled: boolean;
        }>,
      );
      return reply(200, { ok: true });
    }

    return reply(404, {});
  } catch (e) {
    return failure(e);
  }
}
