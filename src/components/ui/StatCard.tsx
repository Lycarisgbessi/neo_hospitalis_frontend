import React, { useState, useEffect } from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Card, CardContent } from './Card';
import { Sparkline } from '../VisualFX';

/** Compteur animé (audit Z6) : interpolation cubique vers la valeur cible. */
export function useCountUp(target: number, duration = 850): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

const defaultCurrency = (n: number) =>
  new Intl.NumberFormat('fr-GN', { style: 'currency', currency: 'GNF', maximumFractionDigits: 0 }).format(n);

export interface StatCardProps {
  title: string;
  /** Valeur cible : nombre (animé en count-up) ou chaîne déjà formatée. */
  value: string | number;
  icon: React.ReactNode;
  trend?: number | null;
  trendLabel?: string;
  absoluteValue?: boolean;
  colorClass: string;
  sparkData?: number[];
  /** Formateur monétaire (défaut : GNF fr-GN). */
  formatCurrency?: (n: number) => string;
}

/** Carte statistique animée partagée (Dashboard général + dashboards métier). */
export function StatCard({ title, value, icon, trend, trendLabel, absoluteValue, colorClass, sparkData, formatCurrency = defaultCurrency }: StatCardProps) {
  const isNumeric = typeof value === 'number';
  const animated = useCountUp(isNumeric ? value : 0);
  const display = isNumeric
    ? absoluteValue
      ? formatCurrency(animated)
      : animated.toLocaleString('fr-GN')
    : value;

  return (
    <Card className="border-0 shadow-sm ring-1 ring-slate-200 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 hover:ring-slate-300 group">
      <CardContent className="p-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
            <h3 className="text-3xl font-bold text-slate-900 tracking-tight tabular-nums">{display}</h3>
          </div>
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${colorClass} transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}>
            {icon}
          </div>
        </div>
        {trend !== undefined && trend !== null && (
          <div className="mt-4 flex items-center text-sm">
            {trend > 0 ? (
              <span className="text-green-600 font-medium flex items-center"><ArrowUpRight className="w-4 h-4 mr-0.5" /> {absoluteValue ? formatCurrency(trend) : `+${trend}`}</span>
            ) : trend < 0 ? (
              <span className="text-red-600 font-medium flex items-center"><ArrowDownRight className="w-4 h-4 mr-0.5" /> {absoluteValue ? formatCurrency(Math.abs(trend)) : trend}</span>
            ) : (
              <span className="text-slate-400 font-medium">stable</span>
            )}
            <span className="text-slate-400 ml-2">{trendLabel ?? 'vs hier'}</span>
          </div>
        )}
        {sparkData && sparkData.length > 1 && (
          <div className="mt-3"><Sparkline data={sparkData} width={140} height={32} color="#3b82f6" /></div>
        )}
      </CardContent>
    </Card>
  );
}
