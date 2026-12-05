export interface WorkspaceRealtimeEvent {
  type:
    | 'connected'
    | 'ooda_stage'
    | 'handoff'
    | 'run_updated'
    | 'roster_updated'
    | 'layout_updated';
  workspaceId: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

type Listener = (event: WorkspaceRealtimeEvent) => void;

const globalBus = globalThis as unknown as {
  workspaceEventListeners?: Map<string, Set<Listener>>;
};

function getChannelMap(): Map<string, Set<Listener>> {
  if (!globalBus.workspaceEventListeners) {
    globalBus.workspaceEventListeners = new Map();
  }
  return globalBus.workspaceEventListeners;
}

export function subscribeWorkspaceEvents(
  workspaceId: string,
  listener: Listener
): () => void {
  const map = getChannelMap();
  let set = map.get(workspaceId);
  if (!set) {
    set = new Set();
    map.set(workspaceId, set);
  }
  set.add(listener);

  return () => {
    const current = map.get(workspaceId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      map.delete(workspaceId);
    }
  };
}

/**
 * Broadcasts a live event to all SSE subscribers inside one isolated workspace.
 * Swappable to Supabase Realtime Broadcast channel at Phase 4 deploy cutover.
 */
export function publishWorkspaceEvent(
  workspaceId: string,
  type: WorkspaceRealtimeEvent['type'],
  payload: Record<string, unknown>
): void {
  const set = getChannelMap().get(workspaceId);
  if (!set || set.size === 0) return;

  const event: WorkspaceRealtimeEvent = {
    type,
    workspaceId,
    timestamp: new Date().toISOString(),
    payload,
  };

  set.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // Ignore individual closed listener errors
    }
  });
}
