package com.m45801ch.workschedule;

import android.Manifest;
import android.content.ContentProviderOperation;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.OperationApplicationException;
import android.database.Cursor;
import android.net.Uri;
import android.os.RemoteException;
import android.provider.CalendarContract;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONObject;

// 自製小插件：直接用 Android CalendarContract 寫入日曆
@CapacitorPlugin(
    name = "ShiftCalendar",
    permissions = {
        @Permission(strings = { Manifest.permission.READ_CALENDAR }, alias = "readCalendar"),
        @Permission(strings = { Manifest.permission.WRITE_CALENDAR }, alias = "writeCalendar")
    }
)
public class ShiftCalendarPlugin extends Plugin {

    private static final String SHIFT_TITLE_REGEX = "^[ABCD]班 (早班|中班|夜班|休假)$";
    private static final int BATCH_SIZE = 80;

    private boolean hasCalendarPermissions() {
        return getPermissionState("readCalendar") == PermissionState.GRANTED
            && getPermissionState("writeCalendar") == PermissionState.GRANTED;
    }

    private void requestCalendarPermissions(PluginCall call, String callbackName) {
        requestPermissionForAliases(new String[] { "readCalendar", "writeCalendar" }, call, callbackName);
    }

    @PluginMethod
    public void listCalendars(PluginCall call) {
        if (hasCalendarPermissions()) {
            doListCalendars(call);
        } else {
            requestCalendarPermissions(call, "listCalendarsPermissionCallback");
        }
    }

    @PermissionCallback
    private void listCalendarsPermissionCallback(PluginCall call) {
        if (hasCalendarPermissions()) {
            doListCalendars(call);
        } else {
            call.reject("未取得日曆權限，請到系統設定允許 App 的日曆權限後再試。");
        }
    }

    @PluginMethod
    public void writeEvents(PluginCall call) {
        if (hasCalendarPermissions()) {
            doWrite(call);
        } else {
            requestCalendarPermissions(call, "writeEventsPermissionCallback");
        }
    }

    @PermissionCallback
    private void writeEventsPermissionCallback(PluginCall call) {
        if (hasCalendarPermissions()) {
            doWrite(call);
        } else {
            call.reject("未取得日曆權限，請到系統設定允許 App 的日曆權限後再試。");
        }
    }

    @PluginMethod
    public void deleteEvents(PluginCall call) {
        if (hasCalendarPermissions()) {
            doDelete(call);
        } else {
            requestCalendarPermissions(call, "deleteEventsPermissionCallback");
        }
    }

    @PermissionCallback
    private void deleteEventsPermissionCallback(PluginCall call) {
        if (hasCalendarPermissions()) {
            doDelete(call);
        } else {
            call.reject("未取得日曆權限，請到系統設定允許 App 的日曆權限後再試。");
        }
    }

    private void doListCalendars(PluginCall call) {
        new Thread(() -> {
            try {
                String[] projection = {
                    CalendarContract.Calendars._ID,
                    CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
                    CalendarContract.Calendars.ACCOUNT_NAME,
                    CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL,
                    CalendarContract.Calendars.IS_PRIMARY,
                    CalendarContract.Calendars.SYNC_EVENTS,
                    CalendarContract.Calendars.VISIBLE
                };
                JSArray calendars = new JSArray();
                try (Cursor cursor = getContext().getContentResolver().query(
                        CalendarContract.Calendars.CONTENT_URI, projection, null, null, null)) {
                    if (cursor != null) {
                        while (cursor.moveToNext()) {
                            if (cursor.getInt(3) < CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR) continue;
                            JSObject cal = new JSObject();
                            cal.put("id", cursor.getLong(0));
                            cal.put("title", cursor.getString(1));
                            cal.put("account", cursor.getString(2));
                            cal.put("primary", cursor.getInt(4) == 1);
                            cal.put("sync", cursor.getInt(5) == 1);
                            cal.put("visible", cursor.getInt(6) == 1);
                            calendars.put(cal);
                        }
                    }
                }
                JSObject result = new JSObject();
                result.put("calendars", calendars);
                call.resolve(result);
            } catch (Exception ex) {
                call.reject("讀取日曆清單失敗：" + ex.getMessage());
            }
        }).start();
    }

    // 本機日期鍵（預設時區）：全天事件與一般事件的 DTSTART 用同一把尺比對，避免時差分造成重複
    private String dayKey(long millis) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(millis);
        return String.format(Locale.US, "%04d-%02d-%02d",
            c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    private String calendarAccount(long calendarId) {
        try (Cursor cursor = getContext().getContentResolver().query(
                CalendarContract.Calendars.CONTENT_URI,
                new String[] { CalendarContract.Calendars.ACCOUNT_NAME },
                CalendarContract.Calendars._ID + "=?",
                new String[] { String.valueOf(calendarId) }, null)) {
            if (cursor != null && cursor.moveToFirst()) return cursor.getString(0);
        } catch (Exception ignored) {}
        return String.valueOf(calendarId);
    }

    // 同一帳號下的所有日曆（舊版可能把班表寫進非主要日曆）
    private List<Long> calendarIdsForAccount(long calendarId) {
        List<Long> ids = new ArrayList<>();
        String account = calendarAccount(calendarId);
        try (Cursor cursor = getContext().getContentResolver().query(
                CalendarContract.Calendars.CONTENT_URI,
                new String[] { CalendarContract.Calendars._ID },
                CalendarContract.Calendars.ACCOUNT_NAME + " = ?",
                new String[] { account }, null)) {
            if (cursor != null) while (cursor.moveToNext()) ids.add(cursor.getLong(0));
        } catch (Exception ignored) {}
        if (ids.isEmpty()) ids.add(calendarId);
        return ids;
    }

    // 裝置上所有可寫入的日曆：移除時不依賴使用者目前選的日曆或帳號
    private List<Long> allCalendarIds() {
        List<Long> ids = new ArrayList<>();
        try (Cursor cursor = getContext().getContentResolver().query(
                CalendarContract.Calendars.CONTENT_URI,
                new String[] { CalendarContract.Calendars._ID, CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL },
                null, null, null)) {
            if (cursor != null) {
                while (cursor.moveToNext()) {
                    if (cursor.getInt(1) >= CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR) {
                        ids.add(cursor.getLong(0));
                    }
                }
            }
        } catch (Exception ignored) {}
        return ids;
    }

    // 查區間內本 App 寫入的班表行程（只比對標題符合的項目）
    private List<Long> findShiftEventIds(List<Long> calendarIds, long from, long to) {
        List<Long> ids = new ArrayList<>();
        String[] proj = { CalendarContract.Events._ID, CalendarContract.Events.TITLE };
        for (long cid : calendarIds) {
            try (Cursor cursor = getContext().getContentResolver().query(
                    CalendarContract.Events.CONTENT_URI, proj,
                    CalendarContract.Events.CALENDAR_ID + " = ? AND "
                        + CalendarContract.Events.DTSTART + " >= ? AND "
                        + CalendarContract.Events.DTSTART + " < ? AND "
                        + CalendarContract.Events.DELETED + " = 0",
                    new String[] { String.valueOf(cid), String.valueOf(from), String.valueOf(to) }, null)) {
                if (cursor != null) {
                    while (cursor.moveToNext()) {
                        String title = cursor.getString(1);
                        if (title != null && title.matches(SHIFT_TITLE_REGEX)) {
                            ids.add(cursor.getLong(0));
                        }
                    }
                }
            } catch (Exception ignored) {}
        }
        return ids;
    }

    // 移除本 App 寫入的班表行程（標題 A/B/C/D班 早班/中班/夜班/休假），不碰其他行程
    private void doDelete(PluginCall call) {
        new Thread(() -> {
            try {
                long from = call.getData().optLong("from", 0L);
                long to = call.getData().optLong("to", 0L);
                long calendarId = call.getData().optLong("calendarId", 0L);
                if (calendarId <= 0) calendarId = findDefaultCalendarId();
                String account = calendarId > 0 ? calendarAccount(calendarId) : "";

                // 掃描所有可寫入日曆，確保不同帳號／舊版寫入的班表也能移除
                List<Long> calendarIds = allCalendarIds();
                if (calendarIds.isEmpty() && calendarId > 0) calendarIds.add(calendarId);
                List<Long> ids = findShiftEventIds(calendarIds, from - 86400000L, to);

                Set<Long> unique = new HashSet<>(ids);
                int deleted = 0;
                List<ContentProviderOperation> batch = new ArrayList<>();
                for (Long id : unique) {
                    Uri uri = ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, id);
                    batch.add(ContentProviderOperation.newDelete(uri).build());
                    if (batch.size() >= BATCH_SIZE) {
                        deleted += flushDeletes(batch);
                        batch.clear();
                    }
                }
                if (!batch.isEmpty()) deleted += flushDeletes(batch);

                JSObject result = new JSObject();
                result.put("deleted", deleted);
                result.put("found", unique.size());
                result.put("calendarAccount", account);
                call.resolve(result);
            } catch (Exception ex) {
                call.reject("移除失敗：" + ex.getMessage());
            }
        }).start();
    }

    private int flushDeletes(List<ContentProviderOperation> batch) {
        int total = 0;
        try {
            android.content.ContentProviderResult[] results =
                getContext().getContentResolver().applyBatch(CalendarContract.AUTHORITY, new ArrayList<>(batch));
            for (android.content.ContentProviderResult r : results) {
                if (r != null && r.count > 0) total += r.count;
            }
            return total;
        } catch (Exception ex) {
            // 批次失敗時逐筆刪，單筆失敗不影響其他行程
        }
        for (ContentProviderOperation op : batch) {
            try {
                Uri uri = CalendarContract.Events.CONTENT_URI.buildUpon()
                    .appendPath(op.getUri().getLastPathSegment()).build();
                total += getContext().getContentResolver().delete(uri, null, null);
            } catch (Exception ignored) {}
        }
        return total;
    }

    private int countShiftEvents(long calendarId, long from, long to) {
        return findShiftEventIds(java.util.Collections.singletonList(calendarId), from - 86400000L, to + 86400000L).size();
    }

    private long findDefaultCalendarId() {
        String[] projection = { CalendarContract.Calendars._ID, CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL, CalendarContract.Calendars.IS_PRIMARY };
        long fallback = -1;
        try (Cursor cursor = getContext().getContentResolver().query(
                CalendarContract.Calendars.CONTENT_URI, projection, null, null, null)) {
            if (cursor != null) {
                while (cursor.moveToNext()) {
                    long id = cursor.getLong(0);
                    int access = cursor.getInt(1);
                    int primary = cursor.getInt(2);
                    if (access < CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR) continue;
                    if (primary == 1) return id;
                    if (fallback < 0) fallback = id;
                }
            }
        } catch (Exception ignored) {}
        return fallback;
    }

    // 既有事件去重鍵：標題 + 本機日期
    private Set<String> loadExistingKeys(List<Long> calendarIds, long from, long to) {
        Set<String> existing = new HashSet<>();
        String[] proj = { CalendarContract.Events.TITLE, CalendarContract.Events.DTSTART };
        for (long cid : calendarIds) {
            try (Cursor cursor = getContext().getContentResolver().query(
                    CalendarContract.Events.CONTENT_URI, proj,
                    CalendarContract.Events.CALENDAR_ID + " = ? AND "
                        + CalendarContract.Events.DTSTART + " >= ? AND "
                        + CalendarContract.Events.DTSTART + " < ? AND "
                        + CalendarContract.Events.DELETED + " = 0",
                    new String[] { String.valueOf(cid), String.valueOf(from), String.valueOf(to) }, null)) {
                if (cursor != null) {
                    while (cursor.moveToNext()) {
                        existing.add(cursor.getString(0) + "|" + dayKey(cursor.getLong(1)));
                    }
                }
            } catch (Exception ignored) {}
        }
        return existing;
    }

    private static class EventSpec {
        String title;
        String description;
        long start;
        long end;
        boolean allDay;
        int reminder;
    }

    private int insertOne(long calendarId, EventSpec e, String tz) {
        ContentValues values = new ContentValues();
        values.put(CalendarContract.Events.CALENDAR_ID, calendarId);
        values.put(CalendarContract.Events.TITLE, e.title);
        values.put(CalendarContract.Events.DESCRIPTION, e.description);
        values.put(CalendarContract.Events.DTSTART, e.start);
        values.put(CalendarContract.Events.DTEND, e.end);
        values.put(CalendarContract.Events.EVENT_TIMEZONE, e.allDay ? "UTC" : tz);
        values.put(CalendarContract.Events.ALL_DAY, e.allDay ? 1 : 0);
        Uri uri = getContext().getContentResolver().insert(CalendarContract.Events.CONTENT_URI, values);
        if (uri == null) return 0;
        long eventId = ContentUris.parseId(uri);
        if (!e.allDay && e.reminder > 0) {
            try {
                ContentValues r = new ContentValues();
                r.put(CalendarContract.Reminders.EVENT_ID, eventId);
                r.put(CalendarContract.Reminders.MINUTES, e.reminder);
                r.put(CalendarContract.Reminders.METHOD, CalendarContract.Reminders.METHOD_ALERT);
                getContext().getContentResolver().insert(CalendarContract.Reminders.CONTENT_URI, r);
            } catch (Exception ignored) {}
        }
        return 1;
    }

    // 批次寫入：一個 applyBatch 一次交易，比逐筆 insert 快很多；失敗時退回逐筆
    private int[] flushWrites(long calendarId, List<EventSpec> list, String tz) {
        int created = 0;
        int failed = 0;
        List<ContentProviderOperation> ops = new ArrayList<>();
        List<Integer> insertIndexes = new ArrayList<>();
        for (EventSpec e : list) {
            int insertIndex = ops.size();
            insertIndexes.add(insertIndex);
            ops.add(ContentProviderOperation.newInsert(CalendarContract.Events.CONTENT_URI)
                .withValue(CalendarContract.Events.CALENDAR_ID, calendarId)
                .withValue(CalendarContract.Events.TITLE, e.title)
                .withValue(CalendarContract.Events.DESCRIPTION, e.description)
                .withValue(CalendarContract.Events.DTSTART, e.start)
                .withValue(CalendarContract.Events.DTEND, e.end)
                .withValue(CalendarContract.Events.EVENT_TIMEZONE, e.allDay ? "UTC" : tz)
                .withValue(CalendarContract.Events.ALL_DAY, e.allDay ? 1 : 0)
                .build());
            if (!e.allDay && e.reminder > 0) {
                ops.add(ContentProviderOperation.newInsert(CalendarContract.Reminders.CONTENT_URI)
                    .withValueBackReference(CalendarContract.Reminders.EVENT_ID, insertIndex)
                    .withValue(CalendarContract.Reminders.MINUTES, e.reminder)
                    .withValue(CalendarContract.Reminders.METHOD, CalendarContract.Reminders.METHOD_ALERT)
                    .build());
            }
        }
        try {
            android.content.ContentProviderResult[] results =
                getContext().getContentResolver().applyBatch(CalendarContract.AUTHORITY, new ArrayList<>(ops));
            for (int idx : insertIndexes) {
                android.content.ContentProviderResult r = results[idx];
                if (r != null && r.uri != null) created++;
                else failed++;
            }
            return new int[] { created, failed };
        } catch (Exception ex) {
            // 批次失敗（例如某個欄位被日曆供應器拒絕）改用逐筆寫入
            created = 0;
            failed = 0;
        }
        for (EventSpec e : list) {
            try {
                if (insertOne(calendarId, e, tz) > 0) created++;
                else failed++;
            } catch (Exception ex) {
                failed++;
            }
        }
        return new int[] { created, failed };
    }

    private void doWrite(PluginCall call) {
        new Thread(() -> {
            try {
                JSArray events = call.getArray("events");
                if (events == null || events.length() == 0) { call.reject("沒有要寫入的事件"); return; }
                long calendarId = call.getData().optLong("calendarId", 0L);
                if (calendarId <= 0) calendarId = findDefaultCalendarId();
                if (calendarId < 0) { call.reject("找不到可寫入的日曆，請確認手機已登入帳號並開啟日曆同步。"); return; }
                // 確保目標日曆開啟同步與顯示，否則寫入後 Google 日曆看不到
                try {
                    ContentValues cv = new ContentValues();
                    cv.put(CalendarContract.Calendars.SYNC_EVENTS, 1);
                    cv.put(CalendarContract.Calendars.VISIBLE, 1);
                    getContext().getContentResolver().update(
                        ContentUris.withAppendedId(CalendarContract.Calendars.CONTENT_URI, calendarId), cv, null, null);
                } catch (Exception ignored) {}

                long from = Long.MAX_VALUE, to = Long.MIN_VALUE;
                for (int i = 0; i < events.length(); i++) {
                    JSONObject e = events.getJSONObject(i);
                    from = Math.min(from, e.getLong("start"));
                    to = Math.max(to, e.getLong("end"));
                }
                // 既有事件去重：標題 + 本機日期（含同帳號所有日曆）
                Set<String> existing = loadExistingKeys(
                    calendarIdsForAccount(calendarId), from - 86400000L, to + 86400000L);

                String tz = TimeZone.getDefault().getID();
                int created = 0, skipped = 0, failed = 0;
                List<EventSpec> pending = new ArrayList<>();
                for (int i = 0; i < events.length(); i++) {
                    JSONObject e = events.getJSONObject(i);
                    String title = e.getString("title");
                    long start = e.getLong("start");
                    long end = e.getLong("end");
                    String key = title + "|" + dayKey(start);
                    if (existing.contains(key)) { skipped++; continue; }
                    existing.add(key);
                    EventSpec spec = new EventSpec();
                    spec.title = title;
                    spec.description = e.optString("description", "");
                    spec.start = start;
                    spec.end = end;
                    spec.allDay = e.optBoolean("allDay", false);
                    spec.reminder = e.optInt("reminderMinutes", 0);
                    pending.add(spec);
                    if (pending.size() >= BATCH_SIZE) {
                        int[] r = flushWrites(calendarId, pending, tz);
                        created += r[0];
                        failed += r[1];
                        pending.clear();
                    }
                }
                if (!pending.isEmpty()) {
                    int[] r = flushWrites(calendarId, pending, tz);
                    created += r[0];
                    failed += r[1];
                }

                JSObject result = new JSObject();
                result.put("calendarAccount", calendarAccount(calendarId));
                result.put("created", created);
                result.put("skipped", skipped);
                result.put("failed", failed);
                result.put("verified", countShiftEvents(calendarId, from, to));
                call.resolve(result);
            } catch (Exception ex) {
                call.reject("寫入失敗：" + ex.getMessage());
            }
        }).start();
    }
}
