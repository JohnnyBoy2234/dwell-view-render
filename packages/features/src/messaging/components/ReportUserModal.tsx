// @ts-nocheck
// The generated Supabase types (packages/supabase/src/types.ts) have not yet
// been regenerated to include the user_reports table added in migration
// 20261204120000, so the insert below reports a false type error. Same
// workaround used in ListProperty.tsx and KycManagement.tsx for the same reason.
import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@mzanzihomes/ui/components/dialog';
import { Button } from '@mzanzihomes/ui/components/button';
import { Label } from '@mzanzihomes/ui/components/label';
import { Textarea } from '@mzanzihomes/ui/components/textarea';
import { RadioGroup, RadioGroupItem } from '@mzanzihomes/ui/components/radio-group';
import { Loader2 } from 'lucide-react';
import { supabase } from '@mzanzihomes/supabase/client';
import { useAuth } from '@mzanzihomes/supabase/hooks/useAuth';
import { useToast } from '@mzanzihomes/ui/hooks/use-toast';

interface ReportUserModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reportedUserId: string;
  reportedUserName: string;
  conversationId?: string;
  messageId?: string;
}

const REASONS = [
  { id: 'harassment', label: 'Harassment or abusive language' },
  { id: 'scam', label: 'Suspected scam or fraud' },
  { id: 'inappropriate_content', label: 'Inappropriate content' },
  { id: 'spam', label: 'Spam or unwanted solicitation' },
  { id: 'other', label: 'Other concerns' },
];

// Guideline 1.2 (User-Generated Content): lets a user flag a message or the
// other party in a conversation. Every submission is visible to admins via
// public.user_reports (see useBlockedUsers.ts for the companion block flow).
export function ReportUserModal({
  open,
  onOpenChange,
  reportedUserId,
  reportedUserName,
  conversationId,
  messageId,
}: ReportUserModalProps) {
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();

  const resetForm = () => {
    setReason('');
    setDescription('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!reason) {
      toast({ title: 'Select a reason', description: 'Please choose a reason for reporting.', variant: 'destructive' });
      return;
    }
    if (!description.trim()) {
      toast({ title: 'Add details', description: 'Please describe the issue so our team can follow up.', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('user_reports').insert({
        reporter_id: user.id,
        reported_user_id: reportedUserId,
        conversation_id: conversationId || null,
        message_id: messageId || null,
        reason,
        description: description.trim(),
      });
      if (error) throw error;

      toast({ title: 'Report submitted', description: 'Thank you. Our team will review it shortly.' });
      resetForm();
      onOpenChange(false);
    } catch (err: any) {
      console.error('User report submission error:', err);
      toast({ title: 'Submission failed', description: err.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5">
        <DialogHeader className="mb-2">
          <DialogTitle className="text-base">Report {reportedUserName}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label className="text-sm font-medium">What's the issue?</Label>
            <RadioGroup value={reason} onValueChange={setReason} className="space-y-1.5">
              {REASONS.map((r) => (
                <label
                  key={r.id}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                    reason === r.id ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground'
                  }`}
                >
                  <RadioGroupItem value={r.id} id={`report-${r.id}`} />
                  <span className="text-sm">{r.label}</span>
                </label>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-user-description" className="text-sm font-medium">Details</Label>
            <Textarea
              id="report-user-description"
              placeholder="Describe what happened so our team can investigate…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="resize-none"
              rows={3}
            />
            <p className="text-xs text-muted-foreground">Don't include passwords or payment details.</p>
          </div>

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !reason || !description.trim()} className="flex-1">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
