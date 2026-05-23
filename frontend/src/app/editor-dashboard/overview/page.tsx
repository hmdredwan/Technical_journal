// src/app/editor-dashboard/overview/page.tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiUrl } from '@/utils/api';
import {
  FileText,
  Users,
  UserCheck,
  Clock,
  CheckCircle,
  XCircle,
  RefreshCw,
  AlertCircle,
  Gavel,
  Calendar,
  Archive,
} from 'lucide-react';

type Submission = {
  id: number;
  current_status?: string;
  status?: string;
  final_decision?: string;
  due_date?: string;
};

type ReviewerApplication = {
  id: number;
  status?: string;
};

export default function OverviewContent() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [reviewerApplications, setReviewerApplications] = useState<ReviewerApplication[]>([]);
  const [reviewerCount, setReviewerCount] = useState(0);
  const [submissionPeriods, setSubmissionPeriods] = useState<any[]>([]);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  const token = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('access_token');
  }, []);

  const computeCounts = useMemo(() => {
    const list = Array.isArray(submissions) ? submissions : [];
    const getStatus = (s: any) => (s || '').toString().toLowerCase();

    const totalSubmissions = list.length;
    const deskReviewPending = list.filter((s) => getStatus(s.current_status) === 'desk_review').length;
    const inPeerReview = list.filter((s) => getStatus(s.current_status) === 'under_review').length;
    const revisionRequested = list.filter((s) => getStatus(s.current_status) === 'revision_requested').length;
    const readyForPublication = list.filter((s) => getStatus(s.current_status) === 'ready_for_publication').length;
    const completed = list.filter((s) => getStatus(s.current_status) === 'completed').length;
    const accepted = list.filter((s) => getStatus(s.current_status) === 'accepted').length;
    const rejected = list.filter((s) => getStatus(s.current_status) === 'rejected').length;

    // "Decisions pending" = final_decision is still pending/empty (best-effort).
    const decisionsPending = list.filter((s) => {
      const fd = getStatus(s.final_decision);
      return !fd || fd === 'pending';
    }).length;

    const apps = Array.isArray(reviewerApplications) ? reviewerApplications : [];
    const totalApps = apps.length;
    const appsPending = apps.filter((a) => getStatus(a.status) === 'pending').length;
    const appsApproved = apps.filter((a) => getStatus(a.status) === 'approved').length;
    const appsRejected = apps.filter((a) => getStatus(a.status) === 'rejected').length;

    return {
      totalSubmissions,
      deskReviewPending,
      inPeerReview,
      revisionRequested,
      readyForPublication,
      completed,
      accepted,
      rejected,
      decisionsPending,
      totalApps,
      appsPending,
      appsApproved,
      appsRejected,
    };
  }, [submissions, reviewerApplications]);

  const fetchAll = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [subsRes, appsRes, reviewersRes, periodsRes] = await Promise.all([
        fetch(apiUrl('editor-submissions/'), { headers }),
        fetch(apiUrl('reviewer-applications/'), { headers }),
        fetch(apiUrl('users/reviewers/'), { headers }),
        fetch(apiUrl('admin/submission-periods/'), { headers }),
      ]);

      if (!subsRes.ok) throw new Error('Failed to load submissions.');
      if (!appsRes.ok) throw new Error('Failed to load reviewer applications.');
      if (!reviewersRes.ok) throw new Error('Failed to load reviewers.');
      if (!periodsRes.ok) throw new Error('Failed to load submission periods.');

      const [subsData, appsData, reviewersData, periodsData] = await Promise.all([
        subsRes.json(),
        appsRes.json(),
        reviewersRes.json(),
        periodsRes.json(),
      ]);

      setSubmissions(Array.isArray(subsData) ? subsData : subsData?.results || []);
      setReviewerApplications(Array.isArray(appsData) ? appsData : appsData?.results || []);
      const reviewersList = Array.isArray(reviewersData) ? reviewersData : reviewersData?.results || [];
      setReviewerCount(reviewersList.length);
      setSubmissionPeriods(Array.isArray(periodsData) ? periodsData : periodsData?.results || []);

      setLastUpdatedAt(Date.now());
    } catch (err: any) {
      setError(err?.message || 'Failed to load overview data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial fetch on mount
    fetchAll();
    // Lightweight "real-time" refresh
    const interval = setInterval(() => {
      fetchAll();
    }, 60000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h3 className="text-2xl md:text-3xl font-bold text-gray-900">Editor Dashboard Overview</h3>
          <p className="text-gray-600 mt-2">
            Real-time workload snapshot for screening, peer review, and decisions.
          </p>
          {lastUpdatedAt && (
            <p className="text-xs text-gray-500 mt-2">
              Updated {new Date(lastUpdatedAt).toLocaleTimeString()}
            </p>
          )}
        </div>

        <button
          onClick={fetchAll}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 transition disabled:opacity-60"
        >
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle size={18} className="mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-white border border-gray-100 rounded-2xl p-6 animate-pulse">
              <div className="h-4 w-32 bg-gray-200 rounded mb-3" />
              <div className="h-8 w-20 bg-gray-200 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Submission cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Total Submissions</p>
                  <p className="text-3xl font-extrabold text-gray-900 mt-2">{computeCounts.totalSubmissions}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center">
                  <FileText size={20} className="text-blue-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-purple-600 font-medium">Desk Review Pending</p>
                  <p className="text-3xl font-extrabold text-purple-700 mt-2">{computeCounts.deskReviewPending}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-purple-50 flex items-center justify-center">
                  <Clock size={20} className="text-purple-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-blue-600 font-medium">In Peer Review</p>
                  <p className="text-3xl font-extrabold text-blue-700 mt-2">{computeCounts.inPeerReview}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center">
                  <FileText size={20} className="text-blue-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-orange-600 font-medium">Revision Requested</p>
                  <p className="text-3xl font-extrabold text-orange-700 mt-2">{computeCounts.revisionRequested}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-orange-50 flex items-center justify-center">
                  <AlertCircle size={20} className="text-orange-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-green-700 font-medium">Ready for Publication</p>
                  <p className="text-3xl font-extrabold text-green-700 mt-2">{computeCounts.readyForPublication}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-green-50 flex items-center justify-center">
                  <CheckCircle size={20} className="text-green-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-700 font-medium">Completed</p>
                  <p className="text-3xl font-extrabold text-slate-700 mt-2">{computeCounts.completed}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-slate-50 flex items-center justify-center">
                  <Archive size={20} className="text-slate-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-red-700 font-medium">Rejected</p>
                  <p className="text-3xl font-extrabold text-red-700 mt-2">{computeCounts.rejected}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center">
                  <XCircle size={20} className="text-red-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Decisions Pending</p>
                  <p className="text-3xl font-extrabold text-gray-900 mt-2">{computeCounts.decisionsPending}</p>
                  <p className="text-sm text-gray-500 mt-2">
                    Based on submissions with `final_decision` still pending.
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-gray-50 flex items-center justify-center">
                  <Gavel size={20} className="text-gray-700" />
                </div>
              </div>
            </div>
          </div>

          {/* Reviewer application cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Total Reviewer Applications</p>
                  <p className="text-3xl font-extrabold text-gray-900 mt-2">{computeCounts.totalApps}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center">
                  <UserCheck size={20} className="text-indigo-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-blue-700 font-medium">Pending Applications</p>
                  <p className="text-3xl font-extrabold text-blue-700 mt-2">{computeCounts.appsPending}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center">
                  <Clock size={20} className="text-blue-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-green-700 font-medium">Approved Applications</p>
                  <p className="text-3xl font-extrabold text-green-700 mt-2">{computeCounts.appsApproved}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-green-50 flex items-center justify-center">
                  <CheckCircle size={20} className="text-green-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-red-700 font-medium">Rejected Applications</p>
                  <p className="text-3xl font-extrabold text-red-700 mt-2">{computeCounts.appsRejected}</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center">
                  <XCircle size={20} className="text-red-700" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Total Reviewers</p>
                  <p className="text-3xl font-extrabold text-gray-900 mt-2">{reviewerCount}</p>
                  <p className="text-sm text-gray-500 mt-2">
                    Active reviewers registered in the system.
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center">
                  <Users size={20} className="text-amber-700" />
                </div>
              </div>
            </div>
          </div>

          {/* Submission Periods section */}
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-gradient-to-br from-cyan-50 to-cyan-100 border border-cyan-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-cyan-700 font-medium">Active Submission Periods</p>
                    <p className="text-3xl font-extrabold text-cyan-900 mt-2">
                      {submissionPeriods.filter((p) => p.is_active).length}
                    </p>
                    <p className="text-sm text-cyan-700 mt-2">
                      of {submissionPeriods.length} total periods
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-cyan-200 flex items-center justify-center">
                    <Calendar size={24} className="text-cyan-900" />
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 border border-indigo-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-indigo-700 font-medium">Total Submission Periods</p>
                    <p className="text-3xl font-extrabold text-indigo-900 mt-2">{submissionPeriods.length}</p>
                    <p className="text-sm text-indigo-700 mt-2">
                      Configured periods
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-indigo-200 flex items-center justify-center">
                    <Clock size={24} className="text-indigo-900" />
                  </div>
                </div>
              </div>
            </div>

            {/* Active Submission Periods Details */}
            {submissionPeriods.filter(p => p.is_active).length > 0 && (
              <div>
                <h5 className="text-lg font-bold text-gray-900 mb-4">Active Submission Periods Details</h5>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {submissionPeriods.filter(p => p.is_active).map((period) => (
                    <div key={period.id} className="bg-white border-2 border-green-200 rounded-xl p-4 shadow-sm hover:shadow-lg transition">
                      <h6 className="font-bold text-gray-900 text-sm mb-3">{period.title}</h6>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between bg-blue-50 p-2 rounded">
                          <span className="text-gray-600">Volume:</span>
                          <span className="font-semibold text-blue-900">{period.volume}</span>
                        </div>
                        
                        <div className="flex items-center justify-between bg-purple-50 p-2 rounded">
                          <span className="text-gray-600">Issue:</span>
                          <span className="font-semibold text-purple-900">{period.issue}</span>
                        </div>
                        
                        <div className="flex items-center justify-between bg-orange-50 p-2 rounded">
                          <span className="text-gray-600">Total Manuscripts:</span>
                          <span className="font-extrabold text-orange-900 text-base">{period.submissions_count}</span>
                        </div>

                        <div className="flex items-center justify-between bg-green-50 p-2 rounded">
                          <span className="text-gray-600">Accepted:</span>
                          <span className="font-extrabold text-green-700 text-base">{period.accepted_count || 0}</span>
                        </div>

                        <div className="flex items-center justify-between bg-red-50 p-2 rounded">
                          <span className="text-gray-600">Rejected:</span>
                          <span className="font-extrabold text-red-700 text-base">{period.rejected_count || 0}</span>
                        </div>

                        <div className="flex items-center justify-between bg-blue-50 p-2 rounded">
                          <span className="text-gray-600">Under Review:</span>
                          <span className="font-extrabold text-blue-700 text-base">{period.under_review_count || 0}</span>
                        </div>
                        
                        <div className="text-xs text-gray-500 mt-3 pt-2 border-t">
                          {new Date(period.start_date).toLocaleDateString('en-GB')} - {new Date(period.end_date).toLocaleDateString('en-GB')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}