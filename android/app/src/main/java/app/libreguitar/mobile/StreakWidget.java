package app.libreguitar.mobile;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.text.DateFormat;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** The practice streak on the home screen: the whole month when there is room, this week when there is not. */
public class StreakWidget extends AppWidgetProvider {
    private static final int ROOM_FOR_MONTH = 240; // dp, enough for a month of six weeks

    private static SharedPreferences store(Context c) { return c.getSharedPreferences("streak", Context.MODE_PRIVATE); }

    static void save(Context c, Set<String> days) {
        store(c).edit().putStringSet("days", days).apply();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return; // some devices have no widgets
        for (int id : m.getAppWidgetIds(new ComponentName(c, StreakWidget.class))) show(c, m, id);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) show(c, m, id); }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle options) { show(c, m, id); }

    private static void show(Context c, AppWidgetManager m, int id) {
        // Home screens report the height held sideways as the minimum and held upright as the maximum.
        boolean upright = c.getResources().getConfiguration().orientation == Configuration.ORIENTATION_PORTRAIT;
        String height = upright ? AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT;
        int room = m.getAppWidgetOptions(id).getInt(height);
        boolean tall = room == 0 || room >= ROOM_FOR_MONTH; // 0: not known yet
        Set<String> days = new HashSet<>(store(c).getStringSet("days", Collections.emptySet()));
        m.updateAppWidget(id, draw(c, new Streak(days, Calendar.getInstance(), Calendar.getInstance().getFirstDayOfWeek()), tall));
    }

    static RemoteViews draw(Context c, Streak s, boolean wholeMonth) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.streak_widget);
        int n = s.length();
        v.setTextViewText(R.id.count, String.valueOf(n));
        v.setTextViewText(R.id.unit, c.getResources().getQuantityString(R.plurals.streak_days, n));
        v.setTextViewText(R.id.nudge, c.getString(s.playedToday() ? R.string.streak_played : n > 0 ? R.string.streak_keep : R.string.streak_start));
        Locale locale = Locale.getDefault();
        v.setTextViewText(R.id.month, new SimpleDateFormat("LLLL", locale).format(s.now()));
        v.setViewVisibility(R.id.month, wholeMonth ? View.VISIBLE : View.GONE);

        v.removeAllViews(R.id.calendar);
        RemoteViews letters = row(c);
        for (Calendar d : s.thisWeek()) {
            RemoteViews cell = new RemoteViews(c.getPackageName(), R.layout.streak_letter);
            cell.setTextViewText(R.id.letter, new SimpleDateFormat("ccccc", locale).format(d.getTime()));
            letters.addView(R.id.week, cell);
        }
        v.addView(R.id.calendar, letters);
        for (List<Calendar> week : wholeMonth ? s.month() : Collections.singletonList(s.thisWeek())) {
            RemoteViews line = row(c);
            for (Calendar d : week) line.addView(R.id.week, day(c, s, d));
            v.addView(R.id.calendar, line);
        }
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(R.id.widget, PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }

    private static RemoteViews row(Context c) { return new RemoteViews(c.getPackageName(), R.layout.streak_week); }

    private static RemoteViews day(Context c, Streak s, Calendar d) {
        boolean on = d != null && s.didPlay(d), now = d != null && s.isToday(d);
        RemoteViews cell = new RemoteViews(c.getPackageName(), on ? R.layout.streak_day_on : d != null && s.isFuture(d) ? R.layout.streak_day_later : R.layout.streak_day);
        if (d == null) return cell;
        cell.setTextViewText(R.id.day, String.format(Locale.getDefault(), "%d", d.get(Calendar.DAY_OF_MONTH)));
        if (now) cell.setInt(R.id.day, "setBackgroundResource", on ? R.drawable.day_on_today : R.drawable.day_today);
        String date = DateFormat.getDateInstance(DateFormat.LONG).format(d.getTime());
        cell.setContentDescription(R.id.day, on ? c.getString(R.string.streak_day_played, date) : date);
        return cell;
    }
}
