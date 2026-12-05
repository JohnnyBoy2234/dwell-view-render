// @ts-nocheck
// The generated Supabase types have not yet been regenerated to include the
// user_reports table added in migration 20261204120000, so PostgREST query
// builder calls below report false type errors. Same workaround used
// elsewhere in the admin app (e.g. PropertyReports.tsx) for the same reason.
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@mzanzihomes/ui/components/card';
import { Badge } from '@mzanzihomes/ui/components/badge';
import { Button } from '@mzanzihomes/ui/components/button';
import { Flag, Clock, CheckCircle, XCircle, Ban } from 'lucide-react';
import { supabase } from '@mzanzihomes/supabase/client';
import { useToast } from '@mzanzihomes/ui/hooks/use-toast';
import { format } from 'date-fns';

interface UserReport {
  id: string;
  reporter_id: string;
  reported_user_id: string;
  conversation_id: string | null;
  message_id: string | null;
  reason: string;
  description: string | null;
  status: string;
  created_at: string;
  reviewed_at?: string;
  reporter_profile?: { display_name: string | null } | null;
  reported_profile?: { display_name: string | null } | null;
}

export default function UserReports() {
  const [reports, setReports] = useState<UserReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const { toast } = useToast();

  const fetchReports = async () => {
    try {
      const { data: reportsData, error } = await supabase
        .from('user_reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const rows = reportsData || [];
      const userIds = Array.from(
        new Set(rows.flatMap((r) => [r.reporter_id, r.reported_user_id]))
      );
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, display_name')
        .in('user_id', userIds);

      const profileMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));

      setReports(
        rows.map((r) => ({
          ...r,
          reporter_profile: profileMap.get(r.reporter_id) || null,
          reported_profile: profileMap.get(r.reported_user_id) || null,
        }))
      );
    } catch (error: any) {
      console.error('Error fetching user reports:', error);
      toast({ title: 'Error', description: 'Failed to load user reports', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const updateReportStatus = async (reportId: string, status: string) => {
    setUpdating(true);
    try {
      const { error } = await supabase
        .from('user_reports')
        .update({ status, reviewed_at: new Date().toISOString() })
        .eq('id', reportId);
      if (error) throw error;
      toast({ title: 'Report updated', description: `Marked as ${status}` });
      fetchReports();
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to update report', variant: 'destructive' });
    } finally {
      setUpdating(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'reviewed': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'resolved': return 'bg-green-100 text-green-800 border-green-200';
      case 'dismissed': return 'bg-gray-100 text-gray-800 border-gray-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getReasonLabel = (reason: string) => {
    const labels: Record<string, string> = {
      harassment: 'Harassment or abusive language',
      scam: 'Suspected scam or fraud',
      inappropriate_content: 'Inappropriate content',
      spam: 'Spam or unwanted solicitation',
      blocked_user: 'User was blocked',
      other: 'Other',
    };
    return labels[reason] || reason;
  };

  useEffect(() => {
    fetchReports();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading reports...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex items-center gap-3 mb-6">
        <Flag className="h-6 w-6 text-destructive" />
        <h1 className="text-2xl font-bold">User Reports</h1>
        <Badge variant="secondary">{reports.length} Total</Badge>
      </div>

      <div className="grid gap-4">
        {reports.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <div className="text-center">
                <Flag className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                <p className="text-muted-foreground">No user reports found</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          reports.map((report) => (
            <Card key={report.id} className="transition-shadow hover:shadow-md">
              <CardHeader className="pb-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        {report.reason === 'blocked_user' && <Ban className="h-4 w-4 text-destructive" />}
                        {getReasonLabel(report.reason)}
                      </CardTitle>
                      <Badge className={getStatusColor(report.status)}>{report.status}</Badge>
                    </div>
                    <div className="space-y-1 text-sm text-muted-foreground">
                      <p>Reported: {report.reported_profile?.display_name || report.reported_user_id}</p>
                      <p>By: {report.reporter_profile?.display_name || report.reporter_id}</p>
                      <p>Date: {format(new Date(report.created_at), 'PPpp')}</p>
                    </div>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <div className="space-y-4">
                  {report.description && (
                    <div>
                      <h4 className="font-medium mb-2">Description:</h4>
                      <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
                        {report.description}
                      </p>
                    </div>
                  )}

                  {report.status === 'pending' && (
                    <div className="flex gap-2 pt-2">
                      <Button
                        size="sm"
                        onClick={() => updateReportStatus(report.id, 'resolved')}
                        disabled={updating}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateReportStatus(report.id, 'dismissed')}
                        disabled={updating}
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Dismiss
                      </Button>
                    </div>
                  )}

                  {report.reviewed_at && (
                    <p className="text-xs text-muted-foreground">
                      <Clock className="h-3 w-3 inline mr-1" />
                      Reviewed on {format(new Date(report.reviewed_at), 'PPpp')}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
