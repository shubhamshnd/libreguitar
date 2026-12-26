package app.libreguitar.mobile;

import static org.junit.Assert.*;

import java.util.*;
import org.junit.Test;

public class StreakTest {
    private static Calendar day(int y, int m, int d) { return new GregorianCalendar(y, m - 1, d, 23, 30); }
    private static Streak on(Calendar now, String... days) { return new Streak(new HashSet<>(Arrays.asList(days)), now, Calendar.SUNDAY); }

    @Test
    public void countsDaysInARow() {
        String[] played = { "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-20" };
        assertEquals(3, on(day(2026, 12, 25), played).length());
        assertEquals("today is not over yet", 3, on(day(2026, 12, 26), played).length());
        assertEquals("a missed day ends it", 0, on(day(2026, 12, 27), played).length());
        assertEquals("runs across New Year", 2, on(day(2027, 1, 1), "2026-12-31", "2027-01-01").length());
        assertEquals("and a leap day", 3, on(day(2028, 3, 1), "2028-02-28", "2028-02-29", "2028-03-01").length());
    }

    @Test
    public void everyMonthIsWhole() {
        for (int first = 1; first <= 7; first++) for (int m = 1; m <= 12; m++) for (int d : new int[] { 1, 15, 28 }) {
            Calendar now = day(2026, m, d);
            int n = 0;
            for (List<Calendar> week : new Streak(new HashSet<>(), now, first).month()) {
                assertEquals(7, week.size());
                for (int i = 0; i < 7; i++) if (week.get(i) != null) {
                    assertEquals(++n, week.get(i).get(Calendar.DAY_OF_MONTH));
                    assertEquals((first - 1 + i) % 7 + 1, week.get(i).get(Calendar.DAY_OF_WEEK));
                }
            }
            assertEquals(now.getActualMaximum(Calendar.DAY_OF_MONTH), n);
        }
    }
}
