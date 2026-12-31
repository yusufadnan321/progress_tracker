// Dashboard: today's overview, timer, targets, and charts.
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { format } from 'date-fns'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  LineChart, Line, PieChart, Pie, Cell,
} from 'recharts'
import { Plus, Tags, Timer as TimerIcon, Target, BarChart3 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import ProgressRow from '../components/ProgressRow'
import EntryForm from '../components/EntryForm'
import TimerControls from '../components/TimerControls'
import FinalSummary from '../components/FinalSummary'
import PlannedList from '../components/PlannedList'
import ChartTooltip from '../components/ChartTooltip'
import { CategoryDot } from '../components/CategoryDot'
import { useAppData } from '../hooks/useAppData'
import { todayKey, weekRange, monthRange, daysBetween, fromKey } from '../utils/dates'
import { formatHours, round2 } from '../utils/format'
import { totalsByCategory, totalsByDay } from '../utils/stats'

// Shared chart styling: quiet axes and grid so the data stands out.
const AXIS = { stroke: '#94a3b8', fontSize: 12, tickLine: false, axisLine: false }

function StatCard({ label, value, hint }) {
  return (
    <div className="card">
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

export default function Dashboard() {
  const { categories, getEntriesInRange } = useAppData()
  const [showForm, setShowForm] = useState(false)

  const data = useMemo(() => {
    const today = todayKey()
    const week = weekRange()
    const month = monthRange()
    const from = week.start < month.start ? week.start : month.start
    const to = week.end > month.end ? week.end : month.end
    const all = getEntriesInRange(from, to)
    const byDay = totalsByDay(all)

    // Weekly stacked bar chart: one row per day, one key per category id
    const weekBars = daysBetween(week.start, week.end).map((d) => ({
      label: format(fromKey(d), 'EEE'),
      date: d,
      ...Object.fromEntries(categories.map((c) => [c.id, byDay[d]?.byCategory[c.id] || 0])),
    }))

    // Monthly trend line: total hours per day (future days left empty)
    const monthLine = daysBetween(month.start, month.end).map((d) => ({
      label: format(fromKey(d), 'd'),
      date: d,
      hours: d > today ? null : byDay[d]?.total || 0,
    }))

    const monthTotals = totalsByCategory(all, month.start, month.end)
    const monthSum = round2(Object.values(monthTotals).reduce((a, b) => a + b, 0))
    const pie = categories
      .filter((c) => monthTotals[c.id] > 0)
      .map((c) => ({ name: c.name, value: monthTotals[c.id], fill: c.color }))

    return {
      today: totalsByCategory(all, today, today),
      todayTotal: byDay[today]?.total || 0,
      week: totalsByCategory(all, week.start, week.end),
      weekTotal: round2(daysBetween(week.start, week.end).reduce((s, d) => s + (byDay[d]?.total || 0), 0)),
      monthSum,
      weekBars,
      monthLine,
      pie,
    }
  }, [categories, getEntriesInRange])

  // ----- First run: no categories yet -----
  if (categories.length === 0) {
    return (
      <>
        <PageHeader title="Welcome 👋" subtitle="Track your work, study and other hours – privately, on this device." />
        <EmptyState
          icon={Tags}
          title="Start by creating a category"
          message="Categories are the things you track, like Office, Study, Lab or Gym. Give each one a color and an optional daily or weekly target."
          action={<Link to="/categories" className="btn-primary"><Plus size={16} /> Create a category</Link>}
        />
      </>
    )
  }

  const hasWeekData = data.weekTotal > 0
  const hasMonthData = data.monthSum > 0

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={format(new Date(), 'EEEE, d MMMM yyyy')}
        actions={<button className="btn-primary" onClick={() => setShowForm(true)}><Plus size={16} /> Add entry</button>}
      />

      {/* Top row: stats + timer */}
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Today" value={formatHours(data.todayTotal)} hint="logged so far" />
        <StatCard label="This week" value={formatHours(data.weekTotal)} hint={`${formatHours(data.monthSum)} this month`} />
        <div className="card">
          <h2 className="card-title"><TimerIcon size={16} /> Timer</h2>
          <TimerControls />
        </div>
      </div>

      {/* Targets */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="card-title"><Target size={16} /> Today vs daily target</h2>
          <div className="space-y-1">
            {categories.map((c) => <ProgressRow key={c.id} category={c} logged={data.today[c.id] || 0} target={c.targetDaily} />)}
          </div>
          <div className="mt-4">
            <PlannedList date={todayKey()} />
          </div>
        </section>
        <section className="card">
          <h2 className="card-title"><Target size={16} /> This week vs weekly target</h2>
          <div className="space-y-1">
            {categories.map((c) => <ProgressRow key={c.id} category={c} logged={data.week[c.id] || 0} target={c.targetWeekly} />)}
          </div>
        </section>
      </div>

      {/* Charts */}
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <h2 className="card-title"><BarChart3 size={16} /> This week – hours per day</h2>
          {hasWeekData ? (
            <div className="chart-gap h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.weekBars} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="label" {...AXIS} />
                  <YAxis {...AXIS} allowDecimals={false} unit="h" />
                  <Tooltip content={<ChartTooltip showTotal />} cursor={{ fill: '#94a3b8', fillOpacity: 0.1 }} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  {categories.map((c, i) => (
                    <Bar
                      key={c.id}
                      dataKey={c.id}
                      name={c.name}
                      stackId="day"
                      fill={c.color}
                      maxBarSize={40}
                      radius={i === categories.length - 1 ? [4, 4, 0, 0] : 0}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No hours this week yet" message="Start the timer or add an entry and your week will show up here." />
          )}
        </section>

        <section className="card lg:col-span-2">
          <h2 className="card-title">This month by category</h2>
          {hasMonthData ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
              <div className="chart-gap relative h-48 w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.pie} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="100%" paddingAngle={1}>
                      {data.pie.map((p) => <Cell key={p.name} fill={p.fill} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                {/* Total in the middle of the donut */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold tabular-nums">{formatHours(data.monthSum)}</span>
                  <span className="text-[11px] text-slate-500">total</span>
                </div>
              </div>
              {/* Legend with values (so color is never the only clue) */}
              <ul className="w-full space-y-1.5 text-sm">
                {data.pie.map((p) => (
                  <li key={p.name} className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2"><CategoryDot color={p.fill} /><span className="truncate">{p.name}</span></span>
                    <span className="tabular-nums text-slate-500">
                      {formatHours(p.value)} · {Math.round((p.value / data.monthSum) * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyState title="No hours this month yet" />
          )}
        </section>

        <section className="card lg:col-span-5">
          <h2 className="card-title">Monthly trend – total hours per day</h2>
          {hasMonthData ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.monthLine} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" minTickGap={12} />
                  <YAxis {...AXIS} allowDecimals={false} unit="h" />
                  <Tooltip
                    content={<ChartTooltip labelFormatter={(l) => `Day ${l}`} />}
                    cursor={{ stroke: '#94a3b8', strokeDasharray: '3 3' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="hours"
                    name="Total"
                    stroke="#2a78d6"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--chart-surface)' }}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No data for this month yet" />
          )}
        </section>
      </div>

      <div className="mt-4">
        <FinalSummary />
      </div>

      {showForm && <EntryForm onClose={() => setShowForm(false)} />}
    </>
  )
}
