import { useMemo, useState } from 'react';
import { Activity, Download, Search } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ROLE_DEFINITIONS } from '../../types/erp';
import { Badge, Button, Card, EmptyState, Input, Select } from '../ui';
import { exportToCSV, formatRelativeTime } from '../../utils/format';

export function ActivityLogPage() {
  const { db } = useERP();
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.activities.filter((a) => {
      const sevOk = severityFilter === 'all' || a.severity === severityFilter;
      const qOk =
        !q ||
        a.action.toLowerCase().includes(q) ||
        a.details.toLowerCase().includes(q) ||
        a.actorName.toLowerCase().includes(q) ||
        (a.refCode ?? '').toLowerCase().includes(q);
      return sevOk && qOk;
    });
  }, [db.activities, search, severityFilter]);

  const handleExport = () => {
    exportToCSV(
      `a-shop-activity-log-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered as unknown as Record<string, unknown>[],
      [
        { key: 'timestamp', label: 'Timestamp' },
        { key: 'actorName', label: 'User' },
        { key: 'actorRole', label: 'Role' },
        { key: 'module', label: 'Module' },
        { key: 'action', label: 'Action' },
        { key: 'details', label: 'Details' },
        { key: 'severity', label: 'Severity' },
        { key: 'refCode', label: 'Ref' },
      ]
    );
  };

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="w-full sm:w-72">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search action, user, ref..."
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <div className="w-full sm:w-44">
              <Select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
              >
                <option value="all">All Severities</option>
                <option value="success">Success</option>
                <option value="normal">Info / Normal</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </Select>
            </div>
          </div>
          <Button variant="outline" size="md" icon={<Download className="h-4 w-4" />} onClick={handleExport}>
            Export CSV
          </Button>
        </div>
      </Card>

      <Card padded={false}>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-6 w-6" />}
            title="No audit records found"
            description="Try clearing your search or severity filter."
          />
        ) : (
          <div className="divide-y divide-[#22272D]">
            {filtered.map((entry) => {
              const tone =
                entry.severity === 'success'
                  ? 'green'
                  : entry.severity === 'critical'
                    ? 'red'
                    : entry.severity === 'warning'
                      ? 'amber'
                      : 'steel';
              return (
                <div
                  key={entry.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#1B1E22] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={tone} dot>
                        {entry.severity}
                      </Badge>
                      <span className="text-sm font-semibold text-[#F2F4F6]">{entry.action}</span>
                      {entry.refCode && (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#121314] border border-[#272C32] text-[#C0C7D0]">
                          {entry.refCode}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9AA4B0] mt-1">{entry.details}</p>
                    <p className="text-[10px] font-mono text-[#6E7781] mt-1.5">
                      {entry.actorName} ({ROLE_DEFINITIONS[entry.actorRole]?.shortLabel ?? entry.actorRole}) · Module: {entry.module}
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="font-mono text-xs text-[#C0C7D0]">{formatRelativeTime(entry.timestamp)}</p>
                    <p className="font-mono text-[10px] text-[#5B646F] mt-0.5">
                      {new Date(entry.timestamp).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
