import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../contexts/SettingsContext';

interface ChartPoint {
  date: string;
  weight?: number | null;
  bench?: number | null;
  squat?: number | null;
  deadlift?: number | null;
}

interface TooltipPayloadItem {
  name?: string;
  value?: number | string | null;
  color?: string;
  dataKey?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  formatDate: (date: string) => string;
  unitLabel: string;
}

const ChartTooltip = ({ active, payload, label, formatDate, unitLabel }: CustomTooltipProps) => {
  if (!active || !payload || payload.length === 0) return null;

  const validItems = payload.filter((item) => item.value !== null && item.value !== undefined);
  if (validItems.length === 0) return null;

  return (
    <div
      style={{
        backgroundColor: 'var(--color-bg-card)',
        border: '1px solid var(--color-border)',
        borderRadius: '10px',
        padding: '0.625rem 0.875rem',
        boxShadow: 'var(--shadow-md)',
        color: 'var(--color-text-primary)',
        fontSize: '0.8125rem',
        minWidth: '140px',
      }}
    >
      <div
        style={{
          fontWeight: 600,
          marginBottom: '0.375rem',
          paddingBottom: '0.25rem',
          borderBottom: '1px solid var(--color-border)',
          color: 'var(--color-text-primary)',
        }}
      >
        {label ? formatDate(String(label)) : ''}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        {validItems.map((entry) => {
          const num = typeof entry.value === 'number' ? Math.round(entry.value * 10) / 10 : entry.value;
          return (
            <div
              key={String(entry.dataKey || entry.name)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', color: 'var(--color-text-secondary)' }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: entry.color || 'var(--color-primary)',
                    flexShrink: 0,
                  }}
                />
                {entry.name}
              </span>
              <span style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>
                {num} {unitLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ProgressChart = ({ data }: { data: ChartPoint[] }) => {
  const { t, i18n } = useTranslation();
  const { formatDate, dateFormat, system } = useSettings();
  const unitLabel = system === 'imperial' ? 'lbs' : (i18n.language === 'ru' ? 'кг' : 'kg');

  if (!data || data.length === 0) {
    return (
      <div
        style={{
          height: '100%',
          minHeight: '240px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--color-text-tertiary)',
          backgroundColor: 'var(--color-bg-input)',
          borderRadius: 'var(--radius-md)',
          padding: '1rem',
          textAlign: 'center',
        }}
      >
        {t('no_data_chart', 'No data to display yet. Log some workouts!')}
      </div>
    );
  }

  const formatAxisDate = (str: string) => {
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const sep = dateFormat.includes('/') ? '/' : '.';
    return dateFormat.startsWith('mm') ? `${mm}${sep}${dd}` : `${dd}${sep}${mm}`;
  };

  return (
    <div className="chart-container">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
          <XAxis
            dataKey="date"
            stroke="var(--color-text-tertiary)"
            tick={{ fill: 'var(--color-text-tertiary)', fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: 'var(--color-border)' }}
            minTickGap={28}
            tickFormatter={formatAxisDate}
          />
          <YAxis
            stroke="var(--color-text-tertiary)"
            tick={{ fill: 'var(--color-text-tertiary)', fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={42}
            domain={['auto', 'auto']}
            padding={{ top: 12, bottom: 8 }}
          />
          <Tooltip
            cursor={{ stroke: 'var(--color-border)', strokeDasharray: '4 4' }}
            content={<ChartTooltip formatDate={formatDate} unitLabel={unitLabel} />}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: '0.75rem', paddingTop: '10px' }} />

          <Line
            name={t('weight', 'Weight')}
            type="monotone"
            dataKey="weight"
            stroke="var(--color-primary)"
            strokeWidth={2}
            dot={{ r: 3 }}
            activeDot={{ r: 5 }}
            connectNulls
            isAnimationActive={false}
          />
          <Line
            name={t('bench_press', 'Bench')}
            type="monotone"
            dataKey="bench"
            stroke="#ef4444"
            strokeWidth={2}
            dot={{ r: 3 }}
            activeDot={{ r: 5 }}
            connectNulls
            isAnimationActive={false}
          />
          <Line
            name={t('squat', 'Squat')}
            type="monotone"
            dataKey="squat"
            stroke="#10b981"
            strokeWidth={2}
            dot={{ r: 3 }}
            activeDot={{ r: 5 }}
            connectNulls
            isAnimationActive={false}
          />
          <Line
            name={t('deadlift', 'Deadlift')}
            type="monotone"
            dataKey="deadlift"
            stroke="#f59e0b"
            strokeWidth={2}
            dot={{ r: 3 }}
            activeDot={{ r: 5 }}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
