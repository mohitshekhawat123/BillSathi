package expo.modules.billsaathireminders

import java.util.TimeZone
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ReminderRulesTest {
  private val utc = TimeZone.getTimeZone("UTC")
  private val april = Day.parse("2026-04-30")
  private val rent = BillRule("rent", "Rent", "Manual", 15000, false, Cycle(Day.parse("2026-01-31"), months = 1), setOf(3, 1, 0))
  private fun plan(bill: BillRule) = ReminderPlan(540, listOf(bill), emptyList(), null)

  @Test fun adjustedDueUsesOriginalTargetAndLeavesNextCycleAlone() {
    val moved = rent.copy(cycle = Cycle(april, months = 1), exceptions = mapOf(
      april to ExceptionDate(false, 25000, null, Day.parse("2026-05-06"))
    ))
    val first = nextReminders(plan(moved), Day.parse("2026-04-26").at(540, utc), utc).single()
    assertEquals("2026-05-03", first.day.toString())
    assertEquals("rent:2026-04-30", first.target)
    assertTrue(first.body.contains("250"))
    val later = nextReminders(plan(moved), Day.parse("2026-05-27").at(540, utc), utc)
    assertTrue(later.any { it.target == "rent:2026-05-30" })
  }

  @Test fun recurrenceClampsMonthEndsAndRecoversTheAnchor() {
    val cycle = rent.cycle
    assertEquals("2026-02-28", cycle.date(1).toString())
    assertEquals("2026-03-31", cycle.date(2).toString())
    assertEquals(april, cycle.date(3))
    assertEquals(3, cycle.onOrAfter(Day.parse("2026-04-01")))
    assertEquals(4, cycle.onOrAfter(Day.parse("2026-05-01")))
    val leaps = Cycle(Day.parse("2024-02-29"), months = 12)
    assertEquals("2025-02-28", leaps.date(1).toString())
    assertEquals("2028-02-29", leaps.date(4).toString())
  }

  @Test fun futureCyclesAndOverdueAlertsDoNotRequireARefresh() {
    val future = rent.copy(cycle = Cycle(april, months = 1))
    var from = Day.parse("2026-04-26").at(540, utc)
    val dates = (1..5).map {
      val reminder = nextReminders(plan(future), from, utc).single()
      from = reminder.whenMillis + 1
      reminder.day.toString() to reminder.body
    }
    assertEquals(listOf("2026-04-27", "2026-04-29", "2026-04-30", "2026-05-01", "2026-05-02"), dates.map { it.first })
    assertTrue(dates.last().second.endsWith("is overdue."))
    val late = nextReminders(plan(future), Day.parse("2027-04-27").at(540, utc), utc)
    assertTrue(late.any { it.target == "rent:2027-04-30" })
    assertTrue(late.any { it.target == "rent:2026-04-30" })
  }

  @Test fun snoozeSuppressesAlertsAndClosedCyclesAreExcluded() {
    val future = rent.copy(cycle = Cycle(april, months = 1), exceptions = mapOf(
      april to ExceptionDate(false, 15000, april + 2),
    ))
    assertEquals(april + 2, nextReminders(plan(future), (april + -3).at(540, utc), utc).single().day)
    val closed = future.copy(exceptions = mapOf(april to ExceptionDate(true, 15000, null)))
    val next = nextReminders(plan(closed), april.at(540, utc), utc).single()
    assertEquals("rent:2026-05-30", next.target)
    assertEquals("2026-05-27", next.day.toString())
  }

  @Test fun notesKeepLocalTimeAndCanRecurBeyondSeveralYears() {
    val monthly = NoteRule("monthly", "Monthly", "", Day.parse("2024-01-31"), 600, "Monthly")
    val yearly = NoteRule("yearly", "Yearly", "", Day.parse("2024-02-29"), 600, "Yearly")
    val once = NoteRule("once", "Once", "", Day.parse("2028-02-29"), 600, "Once")
    val plan = ReminderPlan(540, emptyList(), listOf(monthly, yearly, once), null)
    val local = Day.parse("2028-02-29")
    val india = TimeZone.getTimeZone("Asia/Kolkata")
    val remind = nextReminders(plan, local.at(0, india), india)
    assertEquals(setOf("monthly", "yearly", "once"), remind.map { it.target }.toSet())
    assertEquals(local.at(600, india), remind.first().whenMillis)
    assertEquals(19_800_000L, local.at(600, utc) - remind.first().whenMillis)
    assertTrue(nextReminders(plan, local.at(600, india) + 1, india).none { it.target == "once" })
  }

  @Test fun previouslyDeliveredEventIsNotRepostedByAClockChange() {
    val future = rent.copy(cycle = Cycle(april, months = 1))
    val first = nextReminders(plan(future), april.at(0, utc), utc).single()
    val after = nextReminders(plan(future), april.at(0, utc), utc, setOf(first.key)).single()
    assertEquals(april + 1, after.day)
  }

  @Test fun delayedAlarmCatchesUpOnMultipleTimesTodayWithoutReplayingPreviousDays() {
    val early = NoteRule("early", "Early", "", april + -1, 510, "Daily")
    val late = NoteRule("late", "Late", "", april, 550, "Once")
    val tomorrow = NoteRule("tomorrow", "Tomorrow", "", april + 1, 550, "Once")
    val rules = ReminderPlan(540, emptyList(), listOf(early, late, tomorrow), null)
    val armed = (april + -1).at(510, utc)
    val now = april.at(560, utc)
    val due = dueReminders(rules, armed, now, utc, emptySet()).toList()
    assertEquals(listOf("early", "late"), due.map { it.target })
    assertTrue(due.all { it.day == april })
    assertEquals(listOf("late"), dueReminders(rules, armed, now, utc, setOf(due.first().key)).map { it.target }.toList())
  }

  @Test fun autoPayAndPrepaidUseTheirOwnCopy() {
    val future = rent.copy(autoPay = true, offsets = emptySet(), cycle = Cycle(april, months = 1))
    assertEquals("Auto-pay due today. Keep balance ready.",
      nextReminders(plan(future), april.at(0, utc), utc).single().body)
    val prepaid = future.copy(kind = "Prepaid", autoPay = false, offsets = setOf(1))
    assertEquals("Your plan ends tomorrow. Recharge needed.",
      nextReminders(plan(prepaid), (april + -1).at(0, utc), utc).single().body)
  }
}
