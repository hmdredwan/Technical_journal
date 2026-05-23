'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiUrl } from '@/utils/api';
import { CreditCard, FileText, Save, Search, RefreshCw } from 'lucide-react';

type Tx = {
  id: number;
  submission: number;
  submission_title: string;
  payer_email: string | null;
  amount_bdt: string;
  status: string;
  tran_id: string;
  val_id: string;
  created_at: string;
};

type SubmissionRow = {
  id: number;
  title: string;
  submitted_by?: { email?: string; full_name?: string };
  processing_fee?: { amount_bdt: string; is_enabled: boolean; note: string } | null;
  has_success_payment?: boolean;
};

export default function ManagePayments() {
  const token = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('access_token');
  }, []);

  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [q, setQ] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [amount, setAmount] = useState<string>('0');
  const [enabled, setEnabled] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const fetchAll = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [subsRes, txRes] = await Promise.all([
        fetch(apiUrl('submissions/'), { headers }),
        fetch(apiUrl('admin/payments/transactions/'), { headers }),
      ]);

      const subsData = await subsRes.json().catch(() => null);
      const txData = await txRes.json().catch(() => null);

      if (!subsRes.ok) throw new Error(subsData?.detail || `Submissions load failed (${subsRes.status})`);
      if (!txRes.ok) throw new Error(txData?.detail || `Transactions load failed (${txRes.status})`);

      setSubmissions(Array.isArray(subsData) ? subsData : subsData?.results || []);
      setTransactions(Array.isArray(txData) ? txData : txData?.results || []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load payments data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const startEdit = (s: SubmissionRow) => {
    setEditingId(s.id);
    setAmount(String(s.processing_fee?.amount_bdt ?? '0'));
    setEnabled(Boolean(s.processing_fee?.is_enabled));
    setNote(String(s.processing_fee?.note ?? ''));
    setSuccess('');
    setError('');
  };

  const saveFee = async () => {
    if (!token || !editingId) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch(apiUrl(`admin/submissions/${editingId}/fee/`), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount_bdt: Number(amount) || 0,
          is_enabled: enabled,
          note,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.detail || `Save failed (${res.status})`);
      setSuccess('Fee updated successfully.');
      await fetchAll();
      setEditingId(null);
    } catch (e: any) {
      setError(e?.message || 'Failed to update fee');
    } finally {
      setSaving(false);
    }
  };

  const filteredSubs = submissions.filter((s) => {
    const qq = q.trim().toLowerCase();
    if (!qq) return true;
    return (
      String(s.id).includes(qq) ||
      (s.title || '').toLowerCase().includes(qq) ||
      (s.submitted_by?.email || '').toLowerCase().includes(qq) ||
      (s.submitted_by?.full_name || '').toLowerCase().includes(qq)
    );
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold flex items-center gap-3">
            <CreditCard size={24} className="text-blue-600" />
            Financial Management
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            Set transcript/manuscript processing fees and review SSLCommerz transactions.
          </p>
        </div>
        <button
          onClick={fetchAll}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border bg-white hover:bg-gray-50 transition disabled:opacity-50 self-start"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error ? <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl">{error}</div> : null}
      {success ? <div className="bg-green-50 border border-green-200 text-green-800 p-4 rounded-xl">{success}</div> : null}

      <div className="bg-white rounded-2xl shadow border p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <Search size={18} className="text-gray-500 flex-shrink-0" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search submissions by ID, title, author..."
            className="flex-1 px-4 py-3 border rounded-xl text-sm sm:text-base"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow border p-4 sm:p-6">
          <h4 className="text-lg sm:text-xl font-semibold mb-4 flex items-center gap-2">
            <FileText size={18} />
            Submission Fees
          </h4>

          {loading ? (
            <div className="text-gray-600 py-8 text-center">Loading...</div>
          ) : (
            <div className="space-y-3 max-h-[60vh] sm:max-h-[70vh] overflow-auto">
              {filteredSubs.map((s) => (
                <button
                  key={s.id}
                  onClick={() => startEdit(s)}
                  className="w-full text-left border rounded-xl p-3 sm:p-4 hover:bg-gray-50 transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-gray-900 line-clamp-1 text-sm sm:text-base">
                        #{s.id} {s.title}
                      </div>
                      <div className="text-xs text-gray-600 mt-1">
                        Fee: {s.processing_fee?.is_enabled ? `BDT ${s.processing_fee.amount_bdt}` : 'Not enabled'} • Paid:{' '}
                        {s.has_success_payment ? 'Yes' : 'No'}
                      </div>
                    </div>
                    <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-700 flex-shrink-0">
                      Edit
                    </span>
                  </div>
                </button>
              ))}
              {filteredSubs.length === 0 ? (
                <div className="text-gray-600 py-8 text-center">No submissions match your search.</div>
              ) : null}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl shadow border p-4 sm:p-6">
          <h4 className="text-lg sm:text-xl font-semibold mb-4 flex items-center gap-2">
            <Save size={18} />
            Set Fee
          </h4>

          {!editingId ? (
            <div className="text-gray-600 py-8 text-center">Select a submission on the left to set a fee.</div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Amount (BDT)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-4 py-3 border rounded-xl text-sm sm:text-base"
                />
              </div>
              <div className="flex items-center gap-3">
                <input
                  id="feeEnabled"
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="w-4 h-4"
                />
                <label htmlFor="feeEnabled" className="text-sm font-medium text-gray-700">
                  Enable fee for this submission
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Note (optional)</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-3 border rounded-xl text-sm sm:text-base resize-none"
                />
              </div>
              <button
                onClick={saveFee}
                disabled={saving}
                className="w-full px-5 py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-50 text-sm sm:text-base"
              >
                {saving ? 'Saving...' : 'Save Fee'}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow border p-4 sm:p-6">
        <h4 className="text-lg sm:text-xl font-semibold mb-4">Transactions</h4>
        {loading ? (
          <div className="text-gray-600 py-8 text-center">Loading...</div>
        ) : transactions.length === 0 ? (
          <div className="text-gray-600 py-8 text-center">No transactions yet.</div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-gray-600">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Submission</th>
                    <th className="py-2 pr-4">Payer</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Tran ID</th>
                    <th className="py-2 pr-4">Val ID</th>
                  </tr>
                </thead>
                <tbody className="text-gray-800">
                  {transactions.map((t) => (
                    <tr key={t.id} className="border-t">
                      <td className="py-2 pr-4 whitespace-nowrap">{new Date(t.created_at).toLocaleString()}</td>
                      <td className="py-2 pr-4 min-w-[240px]">{t.submission_title}</td>
                      <td className="py-2 pr-4">{t.payer_email || '-'}</td>
                      <td className="py-2 pr-4">BDT {t.amount_bdt}</td>
                      <td className="py-2 pr-4">{t.status}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{t.tran_id}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{t.val_id || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-4">
              {transactions.map((t) => (
                <div key={t.id} className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="font-medium text-gray-900 line-clamp-2 flex-1">
                        {t.submission_title}
                      </div>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        t.status.toLowerCase() === 'success' ? 'bg-green-100 text-green-800' :
                        t.status.toLowerCase() === 'failed' ? 'bg-red-100 text-red-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {t.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Amount:</span>
                        <div className="font-medium">BDT {t.amount_bdt}</div>
                      </div>
                      <div>
                        <span className="text-gray-500">Payer:</span>
                        <div className="font-medium truncate">{t.payer_email || '-'}</div>
                      </div>
                      <div className="col-span-2">
                        <span className="text-gray-500">Date:</span>
                        <div className="font-medium">{new Date(t.created_at).toLocaleString()}</div>
                      </div>
                    </div>

                    <div className="border-t pt-3 space-y-2">
                      <div>
                        <span className="text-gray-500 text-xs">Transaction ID:</span>
                        <div className="font-mono text-xs bg-white px-2 py-1 rounded border break-all">
                          {t.tran_id}
                        </div>
                      </div>
                      {t.val_id && (
                        <div>
                          <span className="text-gray-500 text-xs">Validation ID:</span>
                          <div className="font-mono text-xs bg-white px-2 py-1 rounded border break-all">
                            {t.val_id}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

