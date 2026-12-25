package expo.modules.billsaathireminders

import java.text.NumberFormat
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.Locale
import java.util.TimeZone

private const val DAY = 86_400_000L
private val utc = TimeZone.getTimeZone("UTC")

// Civil dates use UTC only for arithmetic. Wall-clock times are resolved in the current phone timezone.
internal data class Day(val number: Long) : Comparable<Day> {
  override fun compareTo(other: Day) = number.compareTo(other.number)
  operator fun plus(days: Long) = Day(number + days)
  operator fun minus(other: Day) = number - other.number
  private fun calendar() = GregorianCalendar(utc).apply { timeInMillis = number * DAY }
  val monthIndex: Int get() = calendar().run { get(Calendar.YEAR) * 12 + get(Calendar.MONTH) }

  fun months(offset: Int) = calendar().run {
    add(Calendar.MONTH, offset)
    Day(Math.floorDiv(timeInMillis, DAY))
  }

  fun at(minutes: Int, zone: TimeZone): Long {
    val date = calendar()
    return GregorianCalendar(zone).apply {
      clear()
      set(date.get(Calendar.YEAR), date.get(Calendar.MONTH), date.get(Calendar.DAY_OF_MONTH), minutes / 60, minutes % 60)
    }.timeInMillis
  }

  override fun toString(): String = calendar().run {
    String.format(Locale.ROOT, "%04d-%02d-%02d", get(Calendar.YEAR), get(Calendar.MONTH) + 1, get(Calendar.DAY_OF_MONTH))
  }

  companion object {
    fun parse(date: String): Day {
      val parts = date.split('-').map(String::toInt)
      return date(parts[0], parts[1] - 1, parts[2])
    }

    fun local(epoch: Long, zone: TimeZone): Day = GregorianCalendar(zone).run {
      timeInMillis = epoch
      date(get(Calendar.YEAR), get(Calendar.MONTH), get(Calendar.DAY_OF_MONTH))
    }

    private fun date(year: Int, month: Int, day: Int) = GregorianCalendar(utc).run {
      clear()
      isLenient = false
      set(year, month, day)
      Day(Math.floorDiv(timeInMillis, DAY))
    }
  }
}

internal data class Cycle(val first: Day, val months: Int = 0, val days: Int = 0) {
  init { require(months > 0 || days > 0) }
  fun date(index: Int): Day = if (months > 0) first.months(index * months) else first + index.toLong() * days

  fun onOrAfter(target: Day): Int {
    if (target <= first) return 0
    val index = if (months > 0) (target.monthIndex - first.monthIndex) / months else ((target - first) / days).toInt()
    return if (date(index) < target) index + 1 else index
  }
}

internal data class ExceptionDate(val closed: Boolean, val amount: Long, val snooze: Day?, val adjustedDue: Day? = null)
internal data class BillRule(
  val id: String, val name: String, val kind: String, val amount: Long, val autoPay: Boolean,
  val cycle: Cycle, val offsets: Set<Int>, val exceptions: Map<Day, ExceptionDate> = emptyMap(),
)
internal data class NoteRule(val id: String, val title: String, val body: String, val first: Day, val time: Int, val repeat: String)
internal data class ReminderPlan(val time: Int, val bills: List<BillRule>, val notes: List<NoteRule>, val backup: Day?)
internal data class Reminder(
  val whenMillis: Long, val day: Day, val time: Int, val kind: String, val target: String, val title: String, val body: String,
) {
  val key get() = "$kind:$target:$time:$day"
}

internal fun nextReminders(plan: ReminderPlan, from: Long, zone: TimeZone, sent: Set<String> = emptySet()): List<Reminder> {
  var earliest = Long.MAX_VALUE
  val matches = linkedMapOf<String, Reminder>()
  val today = Day.local(from, zone)

  fun start(time: Int) = if (today.at(time, zone) < from) today + 1 else today

  fun offer(day: Day, time: Int, kind: String, target: String, title: String, body: String): Boolean {
    val whenMillis = day.at(time, zone)
    val reminder = Reminder(whenMillis, day, time, kind, target, title, body)
    if (whenMillis < from || reminder.key in sent) return false
    if (whenMillis < earliest) {
      earliest = whenMillis
      matches.clear()
    }
    if (whenMillis == earliest) matches[reminder.key] = reminder
    return true
  }

  val billStart = start(plan.time)
  for (bill in plan.bills) {
    fun offerBill(day: Day, due: Day): Boolean {
      return offer(day, plan.time, "bill", "${bill.id}:$due", bill.name, billMessage(bill, day, due))
    }

    // Advance reminders are separate from the oldest unpaid cycle’s daily reminder.
    for (offset in if (bill.autoPay) bill.offsets + 0 else bill.offsets) {
      var index = bill.cycle.onOrAfter(billStart + offset.toLong())
      while (true) {
        val due = bill.cycle.date(index++)
        val reminderDay = due + -offset.toLong()
        val state = bill.exceptions[due]
        if (state?.closed == true || state?.adjustedDue != null || state?.snooze?.let { reminderDay < it } == true) continue
        if (offerBill(reminderDay, due)) break
      }
    }
    for ((due, state) in bill.exceptions) {
      val adjusted = state.adjustedDue
      if (!state.closed && adjusted != null) {
        for (offset in if (bill.autoPay) bill.offsets + 0 else bill.offsets) {
          val date = adjusted + -offset.toLong()
          if (state.snooze == null || date >= state.snooze) offerBill(date, due)
        }
      }
      val snooze = state.snooze
      if (!state.closed && snooze != null && snooze >= billStart) offerBill(snooze, due)
    }
    var index = 0
    while (bill.exceptions[bill.cycle.date(index)]?.let { it.closed || it.adjustedDue != null } == true) index++
    val oldest = bill.cycle.date(index)
    // An edited recurrence can leave a snoozed bill with an existing, off-cycle date.
    fun effective(key: Day) = bill.exceptions[key]?.adjustedDue ?: key
    val overdueTarget = (bill.exceptions.filterValues { !it.closed }.keys + oldest).minBy { effective(it) }
    val snooze = bill.exceptions[overdueTarget]?.snooze
    var reminderDay = maxOf(billStart, effective(overdueTarget) + 1, snooze ?: billStart)
    while (!offerBill(reminderDay, overdueTarget)) reminderDay += 1
  }

  for (note in plan.notes) {
    val fromDay = start(note.time)
    fun offerNote(date: Day) = offer(date, note.time, "note", note.id, note.title, note.body)
    if (note.repeat == "Once") {
      if (note.first >= fromDay) offerNote(note.first)
      continue
    }
    val cycle = when (note.repeat) {
      "Daily" -> Cycle(note.first, days = 1)
      "Weekly" -> Cycle(note.first, days = 7)
      "Monthly" -> Cycle(note.first, months = 1)
      "Yearly" -> Cycle(note.first, months = 12)
      else -> continue
    }
    var index = cycle.onOrAfter(fromDay)
    while (!offerNote(cycle.date(index++))) { /* Skip an already delivered date. */ }
  }

  plan.backup?.let {
    val cycle = Cycle(it, days = 7)
    var index = cycle.onOrAfter(billStart)
    while (!offer(cycle.date(index++), plan.time, "backup", "", "Back up BillSaathi", "Save a copy of your bills and notes.")) {
      /* Skip an already delivered date. */
    }
  }
  return matches.values.toList()
}

internal fun dueReminders(plan: ReminderPlan, armed: Long, now: Long, zone: TimeZone, sent: Set<String>): Sequence<Reminder> = sequence {
  if (armed <= 0 || armed > now) return@sequence
  var from = maxOf(armed, Day.local(now, zone).at(0, zone))
  while (true) {
    val matches = nextReminders(plan, from, zone, sent)
    val next = matches.firstOrNull()?.whenMillis ?: break
    if (next > now) break
    yieldAll(matches)
    from = next + 1
  }
}

private fun billMessage(bill: BillRule, day: Day, anchor: Day): String {
  val due = bill.exceptions[anchor]?.adjustedDue ?: anchor
  val left = due - day
  if (bill.autoPay) return when {
    left == 0L -> "Auto-pay due today. Keep balance ready."
    left > 0 -> "Auto-pay on $due. Keep balance ready."
    else -> "Check whether the auto-pay went through."
  }
  val whenText = when (left) {
    0L -> "today"
    1L -> "tomorrow"
    else -> "in $left days"
  }
  if (bill.kind == "Prepaid") return if (left < 0) "Your plan has ended. Recharge needed." else "Your plan ends $whenText. Recharge needed."
  val amount = NumberFormat.getNumberInstance(Locale("en", "IN")).format((bill.exceptions[anchor]?.amount ?: bill.amount) / 100.0)
  return if (left < 0) "₹$amount is overdue." else "₹$amount due $whenText."
}
