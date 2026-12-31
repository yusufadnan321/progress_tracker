// Repeating entries.
//
// A repeating rule (e.g. "Office 8h every weekday") is stored ONCE. When we
// need the entries for some dates, we "expand" the rule into virtual entries.
// Virtual entries are not stored; they have `virtual: true` and an id like
// "r:<ruleId>:<date>". Editing one occurrence turns it into a real entry and
// adds the date to the rule's skipDates (see storage.overrideOccurrence).
import { daysBetween, fromKey, WEEKDAY_NAMES, WEEKDAY_ORDER } from './dates'

/** Does `rule` produce an occurrence on `dateKey`? */
export function ruleOccursOn(rule, dateKey) {
  if (dateKey < rule.startDate) return false
  if (rule.endDate && dateKey > rule.endDate) return false
  if (rule.skipDates?.includes(dateKey)) return false
  const day = fromKey(dateKey).getDay() // 0 = Sunday
  if (rule.pattern === 'daily') return true
  if (rule.pattern === 'weekdays') return day >= 1 && day <= 5
  if (rule.pattern === 'weekly') return (rule.weekDays || []).includes(day)
  return false
}

/** Virtual entries for all rules between two date keys (inclusive). */
export function expandRecurring(rules, startKey, endKey) {
  const result = []
  if (!rules.length) return result
  for (const dateKey of daysBetween(startKey, endKey)) {
    for (const rule of rules) {
      if (ruleOccursOn(rule, dateKey)) {
        result.push({
          id: `r:${rule.id}:${dateKey}`,
          virtual: true,
          recurringId: rule.id,
          date: dateKey,
          categoryId: rule.categoryId,
          title: rule.title,
          hours: rule.hours,
          startTime: rule.startTime || '',
          endTime: rule.endTime || '',
          source: 'recurring',
        })
      }
    }
  }
  return result
}

/** Human readable description, e.g. "Every weekday" or "Weekly on Mon, Wed". */
export function describeRule(rule) {
  if (rule.pattern === 'daily') return 'Every day'
  if (rule.pattern === 'weekdays') return 'Every weekday (Mon–Fri)'
  const days = WEEKDAY_ORDER.filter((d) => rule.weekDays?.includes(d)).map((d) => WEEKDAY_NAMES[d])
  return `Weekly on ${days.join(', ') || '—'}`
}
