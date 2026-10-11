import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { reportsAPI, qualityAPI, tqmAPI, employeesAPI, validationAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import LoadingState from '../components/ui/LoadingState';
import LightDashboard from './dashboard/LightDashboard';
import DarkDashboard from './dashboard/DarkDashboard';

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [deptDist, setDeptDist] = useState([]);
  const [qualityTrends, setQualityTrends] = useState([]);
  const [paretoData, setParetoData] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [recentEmployees, setRecentEmployees] = useState([]);
  const [validationStats, setValidationStats] = useState(null);
  const [reachTrend, setReachTrend] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const { isDark } = useTheme();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [sumRes, deptRes, trendRes, paretoRes, auditRes, empRes, valRes, reachRes] =
        await Promise.all([
          reportsAPI.getSummary(),
          reportsAPI.getDeptDistribution(),
          qualityAPI.getTrends(),
          tqmAPI.getPareto(),
          reportsAPI.getAuditActivity(),
          employeesAPI.getAll({ per_page: 10, sort_by: 'created_at', sort_dir: 'desc' }),
          validationAPI.getStats(),
          reportsAPI.getReachTrend().catch(() => ({ data: { trend: [] } })),
        ]);

      setSummary(sumRes.data);
      setDeptDist(deptRes.data.distribution || []);
      setQualityTrends(trendRes.data.trends || []);
      setParetoData(paretoRes.data.pareto || []);
      setRecentLogs(auditRes.data.recent || []);
      setRecentEmployees(empRes.data.employees || []);
      setValidationStats(valRes.data || null);
      setReachTrend(reachRes.data?.trend || []);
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
    user,
    scanning,
    onTriggerScan: handleTriggerScan,
    navigate,
  };

  return isDark ? (
    <DarkDashboard {...commonProps} />
  ) : (
    <LightDashboard {...commonProps} />
  );
}
