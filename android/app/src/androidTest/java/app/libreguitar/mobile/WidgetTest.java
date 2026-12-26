package app.libreguitar.mobile;

import static org.junit.Assert.*;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.util.*;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Draws the real widget the way a home screen does, checks it and keeps a picture. */
@RunWith(AndroidJUnit4.class)
public class WidgetTest {
    private final Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();

    private View draw(String name, Calendar now, boolean month, int w, int h, String... days) throws Exception {
        float dp = context.getResources().getDisplayMetrics().density;
        View[] out = new View[1];
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            FrameLayout home = new FrameLayout(context);
            out[0] = StreakWidget.draw(context, new Streak(new HashSet<>(Arrays.asList(days)), now, Calendar.SUNDAY), month).apply(context, home);
            home.addView(out[0]);
            home.measure(View.MeasureSpec.makeMeasureSpec((int) (w * dp), View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec((int) (h * dp), View.MeasureSpec.EXACTLY));
            home.layout(0, 0, home.getMeasuredWidth(), home.getMeasuredHeight());
        });
        Bitmap b = Bitmap.createBitmap((int) (w * dp), (int) (h * dp), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(Color.GRAY);
        out[0].draw(c);
        String dir = InstrumentationRegistry.getArguments().getString("additionalTestOutputDir");
        if (dir != null) try (FileOutputStream f = new FileOutputStream(new File(dir, name + ".png"))) { b.compress(Bitmap.CompressFormat.PNG, 100, f); }
        return out[0];
    }
    private static String text(View v, int id) { return ((TextView) v.findViewById(id)).getText().toString(); }

    @Test
    public void showsStreakAndMonth() throws Exception {
        View v = draw("month", new GregorianCalendar(2026, 11, 26, 21, 0), true, 320, 260, "2026-12-26", "2026-12-25", "2026-12-24", "2026-12-23", "2026-12-18", "2026-12-11");
        assertEquals("4", text(v, R.id.count));
        assertEquals("days", text(v, R.id.unit));
        assertEquals("Played today", text(v, R.id.nudge));
        assertEquals("letters and five weeks", 6, ((ViewGroup) v.findViewById(R.id.calendar)).getChildCount());
        View six = draw("six-weeks", new GregorianCalendar(2026, 7, 31, 21, 0), true, 250, 240, "2026-08-30");
        ViewGroup weeks = six.findViewById(R.id.calendar);
        assertEquals(7, weeks.getChildCount());
        assertTrue("the last week fits", weeks.getChildAt(6).getBottom() <= weeks.getHeight());
        View day = weeks.getChildAt(6).findViewById(R.id.day);
        assertTrue("day circles are not cut off", weeks.getChildAt(6).getHeight() >= day.getHeight());
    }

    @Test
    public void smallSizeShowsThisWeek() throws Exception {
        View v = draw("week", new GregorianCalendar(2026, 11, 26, 21, 0), false, 250, 110, "2026-12-25");
        assertEquals("1", text(v, R.id.count));
        assertEquals("day", text(v, R.id.unit));
        assertEquals("Play today to keep it", text(v, R.id.nudge));
        assertEquals(2, ((ViewGroup) v.findViewById(R.id.calendar)).getChildCount());
    }
}
