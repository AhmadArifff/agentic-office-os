import { requireWorkspaceAccess } from '@/lib/auth/session';
import {
  subscribeWorkspaceEvents,
  WorkspaceRealtimeEvent,
} from '@/lib/events/workspace-bus';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const access = await requireWorkspaceAccess([
    'owner',
    'admin',
    'member',
    'viewer',
  ]);
  if (!access.ok) {
    return new Response(JSON.stringify({ error: access.error }), {
      status: access.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const workspaceId = access.ctx.workspace.id;
  const encoder = new TextEncoder();

  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sendEvent = (event: WorkspaceRealtimeEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          cleanup?.();
        }
      };

      sendEvent({
        type: 'connected',
        workspaceId,
        timestamp: new Date().toISOString(),
        payload: { workspaceName: access.ctx.workspace.name },
      });

      const unsubscribe = subscribeWorkspaceEvents(workspaceId, sendEvent);
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': ping\n\n'));
        } catch {
          cleanup?.();
        }
      }, 25000);

      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
      };

      request.signal.addEventListener('abort', () => {
        cleanup?.();
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
