import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@mzanzihomes/ui/components/alert-dialog';
import { useToast } from '@mzanzihomes/ui/hooks/use-toast';
import { useBlockedUsers } from '../hooks/useBlockedUsers';

interface BlockUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blockedUserId: string;
  blockedUserName: string;
  /** Called after a successful block so the caller can close the thread immediately. */
  onBlocked?: () => void;
}

// Guideline 1.2 (User-Generated Content): blocking removes the other party
// from this user's conversation list instantly (useWhatsAppMessaging filters
// on blocked_users) and also prevents either side from sending further
// messages (enforced in the messages INSERT RLS policy). The block itself
// auto-files a user_reports row via a DB trigger, so admins are notified of
// every block without this component needing to submit a second report.
export function BlockUserDialog({ open, onOpenChange, blockedUserId, blockedUserName, onBlocked }: BlockUserDialogProps) {
  const { blockUser } = useBlockedUsers();
  const { toast } = useToast();
  const [blocking, setBlocking] = useState(false);

  const handleBlock = async () => {
    setBlocking(true);
    const { error } = await blockUser(blockedUserId);
    setBlocking(false);
    if (error) {
      toast({ title: 'Could not block user', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: `${blockedUserName} has been blocked`, description: "You won't see messages from this user anymore." });
    onOpenChange(false);
    onBlocked?.();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Block {blockedUserName}?</AlertDialogTitle>
          <AlertDialogDescription>
            You won't see this conversation anymore, and {blockedUserName} won't be able to send you any more
            messages. Our team will be notified to review this. You can unblock this user later from Settings.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={blocking}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleBlock}
            disabled={blocking}
            className="bg-destructive hover:bg-destructive/90"
          >
            {blocking ? 'Blocking…' : 'Block'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
