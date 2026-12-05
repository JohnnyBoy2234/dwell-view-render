// @ts-nocheck
// The generated Supabase types (packages/supabase/src/types.ts) have not yet
// been regenerated to include the blocked_users/user_reports tables added in
// migration 20261204120000, so PostgREST query builder calls below report
// false type errors. Same workaround used in ListProperty.tsx and
// KycManagement.tsx for the same reason.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@mzanzihomes/supabase/client';
import { useAuth } from '@mzanzihomes/supabase/hooks/useAuth';

export interface BlockedUserRow {
  id: string;
  blocked_id: string;
  reason: string | null;
  created_at: string;
}

// Guideline 1.2 (User-Generated Content): lets a user block another user.
// Blocking inserts into public.blocked_users, which a DB trigger turns into
// a user_reports row so admins are notified of the behaviour automatically
// (see migration 20261204120000_user_blocking_and_reporting.sql) — callers
// here don't need to file a separate report for a block.
export function useBlockedUsers() {
  const { user } = useAuth();
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [blocked, setBlocked] = useState<BlockedUserRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBlocked = useCallback(async () => {
    if (!user) {
      setBlockedIds(new Set());
      setBlocked([]);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('blocked_users')
      .select('id, blocked_id, reason, created_at')
      .eq('blocker_id', user.id)
      .order('created_at', { ascending: false });
    if (!error && data) {
      setBlocked(data as BlockedUserRow[]);
      setBlockedIds(new Set(data.map((r: any) => r.blocked_id)));
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchBlocked();
  }, [fetchBlocked]);

  const blockUser = useCallback(
    async (blockedId: string, reason?: string) => {
      if (!user) return { error: new Error('Not signed in') };
      const { error } = await supabase
        .from('blocked_users')
        .insert({ blocker_id: user.id, blocked_id: blockedId, reason: reason || null });
      if (!error) {
        setBlockedIds((prev) => new Set(prev).add(blockedId));
        fetchBlocked();
      }
      return { error };
    },
    [user, fetchBlocked]
  );

  const unblockUser = useCallback(
    async (blockedId: string) => {
      if (!user) return { error: new Error('Not signed in') };
      const { error } = await supabase
        .from('blocked_users')
        .delete()
        .eq('blocker_id', user.id)
        .eq('blocked_id', blockedId);
      if (!error) {
        setBlockedIds((prev) => {
          const next = new Set(prev);
          next.delete(blockedId);
          return next;
        });
        fetchBlocked();
      }
      return { error };
    },
    [user, fetchBlocked]
  );

  const isBlocked = useCallback((otherId: string) => blockedIds.has(otherId), [blockedIds]);

  return { blocked, blockedIds, loading, isBlocked, blockUser, unblockUser, refetch: fetchBlocked };
}
