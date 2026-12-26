package app.libreguitar.mobile;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.GregorianCalendar;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** The days someone practised, and what the widget needs to know about them. */
final class Streak {
    private final Set<String> played;
    private final Calendar today;
    private final int firstDay;

    Streak(Set<String> played, Calendar now, int firstDay) {
        this.played = played;
        this.firstDay = firstDay;
        // The app writes ordinary dates, whatever calendar the phone shows. Noon keeps clear of clock changes.
        today = new GregorianCalendar(now.getTimeZone(), Locale.US);
        today.setTimeInMillis(now.getTimeInMillis());
        today.set(Calendar.HOUR_OF_DAY, 12);
    }

    static String key(Calendar d) {
        return String.format(Locale.US, "%04d-%02d-%02d", d.get(Calendar.YEAR), d.get(Calendar.MONTH) + 1, d.get(Calendar.DAY_OF_MONTH));
    }

    boolean didPlay(Calendar d) { return played.contains(key(d)); }
    boolean isToday(Calendar d) { return key(d).equals(key(today)); }
    boolean isFuture(Calendar d) { return key(d).compareTo(key(today)) > 0; }
    Date now() { return today.getTime(); }
    boolean playedToday() { return didPlay(today); }

    /** Days in a row. Today is not over yet, so missing it does not break the streak. */
    int length() {
        Calendar d = (Calendar) today.clone();
        if (!didPlay(d)) d.add(Calendar.DAY_OF_MONTH, -1);
        int n = 0;
        while (didPlay(d)) { n++; d.add(Calendar.DAY_OF_MONTH, -1); }
        return n;
    }

    private Calendar weekStart(Calendar from) {
        Calendar d = (Calendar) from.clone();
        d.add(Calendar.DAY_OF_MONTH, -((d.get(Calendar.DAY_OF_WEEK) - firstDay + 7) % 7));
        return d;
    }

    /** Seven days from the start of the week that d is in. Days of another month are null when wholeMonth is set. */
    private List<Calendar> week(Calendar d, boolean wholeMonth) {
        List<Calendar> out = new ArrayList<>();
        Calendar c = weekStart(d);
        for (int i = 0; i < 7; i++) {
            out.add(wholeMonth && c.get(Calendar.MONTH) != today.get(Calendar.MONTH) ? null : (Calendar) c.clone());
            c.add(Calendar.DAY_OF_MONTH, 1);
        }
        return out;
    }

    List<Calendar> thisWeek() { return week(today, false); }

    List<List<Calendar>> month() {
        List<List<Calendar>> weeks = new ArrayList<>();
        Calendar first = (Calendar) today.clone();
        first.set(Calendar.DAY_OF_MONTH, 1);
        Calendar c = weekStart(first);
        do { weeks.add(week(c, true)); c.add(Calendar.DAY_OF_MONTH, 7); } while (c.get(Calendar.MONTH) == today.get(Calendar.MONTH));
        return weeks;
    }
}
