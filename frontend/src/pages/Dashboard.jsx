import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { reportsAPI, qualityAPI, tqmAPI, employeesAPI, validationAPI, correctionsAPI, approvalsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import LoadingState from '../components/ui/LoadingState';
import VeriqDashboard from './dashboard/VeriqDashboard';

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [deptDist, setDeptDist] = useState([]);
  const [qualityTrends, setQualityTrends] = useState([]);
  const [paretoData, setParetoData] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [recentEmployees, setRecentEmployees] = useState([]);
  const [validationStats, setValidationStats] = useState(null);
  const [reachTrend, setReachTrend] = useState([]);
  const [pendingCorrections, setPendingCorrections] = useState([]);
  const [issuesData, setIssuesData] = useState({ issues: [], counts: {} });
  const [approvalStats, setApprovalStats] = useState(null);
  const [activityData, setActivityData] = useState(null);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const { isDark } = useTheme();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const fetchDailyActivity = async () => {
    try {
      setActivityLoading(true);
      setActivityError(null);
      const res = await reportsAPI.getDailyActivity({ weeks: 6 });
      setActivityData(res.data);
    } catch (err) {
      console.error('Failed to load daily activity:', err);
      setActivityError(err?.response?.data?.error || 'Unable to retrieve activity history');
    } finally {
      setActivityLoading(false);
    }
  };

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [sumRes, deptRes, trendRes, paretoRes, auditRes, empRes, valRes, reachRes, actRes, corrRes, issuesRes, apprRes] =
        await Promise.all([
          reportsAPI.getSummary().catch(() => ({ data: null })),
          reportsAPI.getDeptDistribution().catch(() => ({ data: { distribution: [] } })),
          qualityAPI.getTrends().catch(() => ({ data: { trends: [] } })),
          tqmAPI.getPareto().catch(() => ({ data: { pareto: [] } })),
          reportsAPI.getAuditActivity().catch(() => ({ data: { recent: [] } })),
          employeesAPI.getAll({ per_page: 10, sort_by: 'created_at', sort_dir: 'desc' }).catch(() => ({ data: { employees: [] } })),
          validationAPI.getStats().catch(() => ({ data: null })),
          reportsAPI.getReachTrend().catch(() => ({ data: { trend: [] } })),
          reportsAPI.getDailyActivity({ weeks: 6 }).catch((err) => ({ error: err })),
          correctionsAPI.getAll({ status: 'Pending' }).catch(() => ({ data: { corrections: [] } })),
          qualityAPI.getIssues().catch(() => ({ data: { issues: [], counts: {} } })),
          approvalsAPI.getStats().catch(() => ({ data: { stats: {} } })),
        ]);

      setSummary(sumRes?.data || null);
      setDeptDist(deptRes?.data?.distribution || []);
      setQualityTrends(trendRes?.data?.trends || []);
      setParetoData(paretoRes?.data?.pareto || []);
      setRecentLogs(auditRes?.data?.recent || []);
      setRecentEmployees(empRes?.data?.employees || []);
      setValidationStats(valRes?.data || null);
      setReachTrend(reachRes?.data?.trend || []);
      setPendingCorrections(corrRes?.data?.corrections || []);
      setIssuesData(issuesRes?.data || { issues: [], counts: {} });
      setApprovalStats(apprRes?.data?.stats || null);

      if (actRes?.error) {
        setActivityError('Unable to load daily data activity');
        setActivityData(null);
      } else {
        setActivityData(actRes?.data || null);
        setActivityError(null);
      }
      setActivityLoading(false);
    } catch {
      toast.error('Failed to load real dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleTriggerScan = async () => {
    try {
      setScanning(true);
      const res = await qualityAPI.triggerScan();
      toast.success(res.data.message || 'Quality audit complete');
      await loadDashboardData();
    } catch {
      toast.error('Quality scan failed');
    } finally {
      setScanning(false);
    }
  };

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <LoadingState variant="cards" count={4} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <LoadingState variant="chart" className="lg:col-span-2" />
          <LoadingState variant="chart" />
        </div>
      </div>
    );
  }

  const commonProps = {
    summary,
    deptDist,
    qualityTrends,
    paretoData,
    recentLogs,
    recentEmployees,
    validationStats,
    reachTrend,
    pendingCorrections,
    issuesData,
    approvalStats,
    dailyActivity: activityData,
    activityLoading,
    activityError,
    onRetryActivity: fetchDailyActivity,
    user,
    scanning,
    onTriggerScan: handleTriggerScan,
    navigate,
  };

  return <VeriqDashboard {...commonProps} />;
}
