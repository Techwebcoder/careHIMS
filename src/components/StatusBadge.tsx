import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  switch (status) {
    case 'Available':
    case 'Completed':
    case 'Paid':
    case 'Finalized':
    case 'Active':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
          {status}
        </span>
      );
    case 'Occupied':
    case 'Admitted':
    case 'Checked-in':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 whitespace-nowrap">
          <BedDouble className="h-3.5 w-3.5 shrink-0 text-teal-700" />
          {status}
        </span>
      );
    case 'Booked':
    case 'Confirmed':
    case 'Partially Paid':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          {status}
        </span>
      );
    case 'Cleaning':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 whitespace-nowrap">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-700" />
          {status}
        </span>
      );
    case 'Maintenance':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap">
          <Wrench className="h-3.5 w-3.5 shrink-0 text-slate-600" />
          {status}
        </span>
      );
    case 'Finalized (Admin Override)':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 whitespace-nowrap">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          {status}
        </span>
      );
    case 'Unpaid':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-700" />
          {status}
        </span>
      );
    case 'Cancelled':
    case 'Discharged':
    case 'Inactive':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          {status}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap">
          {status}
        </span>
      );
  }
}
