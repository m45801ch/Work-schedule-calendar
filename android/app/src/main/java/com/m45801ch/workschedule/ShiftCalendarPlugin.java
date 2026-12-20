package com.m45801ch.workschedule;

import android.Manifest;
import android.content.ContentUris;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.HashSet;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONObject;

// 自製小插件：直接用 Android CalendarContract 寫入預設日曆
// （第三方日曆插件在真機上權限呼叫卡住，改自己寫）
@CapacitorPlugin(
    name = "ShiftCalendar",
    permissions = {
        @Permission(strings = { Manifest.permission.READ_CALENDAR }, alias = "readCalendar"),
        @Permission(strings = { Manifest.permission.WRITE_CALENDAR }, alias = "writeCalendar")
    }
)
public class ShiftCalendarPlugin extends Plugin {

    @PluginMethod
    public void writeEvents(PluginCall call) {
        if (getPermissionState("readCalendar") == com.getcapacitor.PermissionState.GRANTED
            && getPermissionState("writeCalendar") == com.getcapacitor.PermissionState.GRANTED) {
            doWrite(call);
        } else {
            requestPermissionForAliases(new String[] { "readCalendar", "writeCalendar" }, call, "writeEventsPermissionCallback");
        }
    }

    @PluginMethod
    public void deleteEvents(PluginCall call) {
        if (getPermissionState("readCalendar") == com.getcapacitor.PermissionState.GRANTED
            && getPermissionState("writeCalendar") == com.getcapacitor.PermissionState.GRANTED) {
            doDelete(call);
        } else {
            requestPermissionForAliases(new String[] { "readCalendar", "writeCalendar" }, call, "deleteEventsPermissionCallback");
        }
    }

    @PermissionCallback
    private void deleteEventsPermissionCallback(PluginCall call) {
        if (getPermissionState("readCalendar") == com.getcapacitor.PermissionState.GRANTED
            && getPermissionState("writeCalendar") == com.getcapacitor.PermissionState.GRANTED) {
            doDelete(call);
        } else {
            call.reject("未取得日曆權限，請到系統設定允許 App 的日曆權限後再試。");
        }
    }

    // 只刪本 App 寫入的班表行程（標題 A/B/C/D班 早班/中班/夜班/休假），不碰其他行程
    private void doDelete(PluginCall call) {
        new Thread(() -> {
            try {
                long from = call.getData().optLong("from", 0L);
                long to = call.getData().optLong("to", 0L);
                long calendarId = call.getData().optLong("calendarId", 0L);
                if (calendarId <= 0) calendarId = findDefaultCalendarId();
                if (calendarId < 0) { call.reject("找不到可寫入的日曆。"); return; }
                String teams = call.getData().optString("teams", "ABCD").replaceAll("[^ABCD]", "");
                if (teams.isEmpty()) teams = "ABCD";
                String titlePattern = "^[" + teams + "]班 (早班|中班|夜班|休假)$";
                // 刪該帳號所有日曆的班表（舊版可能寫進非主要日曆）
                String account = calendarAccount(calendarId);
                java.util.List<Long> calendarIds = new java.util.ArrayList<>();
                try (Cursor cursor = getContext().getContentResolver().query(
                        CalendarContract.Calendars.CONTENT_URI,
                        new String[] { CalendarContract.Calendars._ID },
                        CalendarContract.Calendars.ACCOUNT_NAME + " = ?",
                        new String[] { account }, null)) {
                    if (cursor != null) while (cursor.moveToNext()) calendarIds.add(cursor.getLong(0));
                }
                if (calendarIds.isEmpty()) calendarIds.add(calendarId);
                String[] proj = { CalendarContract.Events._ID, CalendarContract.Events.TITLE };
                java.util.List<Long> ids = new java.util.ArrayList<>();
                for (long cid : calendarIds) {
                    try (Cursor cursor = getContext().getContentResolver().query(
                            CalendarContract.Events.CONTENT_URI, proj,
                            CalendarContract.Events.CALENDAR_ID + " = ? AND "
                                + CalendarContract.Events.DTSTART + " >= ? AND "
                                + CalendarContract.Events.DTSTART + " < ? AND "
                                + CalendarContract.Events.DELETED + " = 0",
                            new String[] { String.valueOf(cid), String.valueOf(from - 86400000L), String.valueOf(to) }, null)) {
                        if (cursor != null) {
                            while (cursor.moveToNext()) {
                                String title = cursor.getString(1);
                                if (title != null && title.matches(titlePattern)) {
                                    ids.add(cursor.getLong(0));
                                }
                            }
                        }
                    }
                }
                int deleted = 0;
                for (long id : new java.util.HashSet<>(ids)) {
                    Uri uri = ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, id);
                    deleted += getContext().getContentResolver().delete(uri, null, null);
                }
                JSObject result = new JSObject();
                result.put("deleted", deleted);
                result.put("calendarAccount", calendarAccount(calendarId));
                call.resolve(result);
            } catch (Exception ex) {
                call.reject("移除失敗：" + ex.getMessage());
            }
        }).start();
    }

    @PermissionCallback
    private void writeEventsPermissionCallback(PluginCall call) {
        if (getPermissionState("readCalendar") == com.getcapacitor.PermissionState.GRANTED
            && getPermissionState("writeCalendar") == com.getcapacitor.PermissionState.GRANTED) {
            doWrite(call);
        } else {
            call.reject("未取得日曆權限，請到系統設定允許 App 的日曆權限後再試。");
        }
    }

    @PluginMethod
    public void listCalendars(PluginCall call) {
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

    private int countShiftEvents(long calendarId, long from, long to) {
        int count = 0;
        try (Cursor cursor = getContext().getContentResolver().query(
                CalendarContract.Events.CONTENT_URI,
                new String[] { CalendarContract.Events.TITLE },
                CalendarContract.Events.CALENDAR_ID + " = ? AND "
                    + CalendarContract.Events.DTSTART + " >= ? AND "
                    + CalendarContract.Events.DTSTART + " < ? AND "
                    + CalendarContract.Events.DELETED + " = 0",
                new String[] { String.valueOf(calendarId), String.valueOf(from - 86400000L), String.valueOf(to + 86400000L) }, null)) {
            if (cursor != null) {
                while (cursor.moveToNext()) {
                    String title = cursor.getString(0);
                    if (title != null && title.matches("^[ABCD]班 (早班|中班|夜班|休假)$")) count++;
                }
            }
        } catch (Exception ignored) {}
        return count;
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
        }
        return fallback;
    }

    private void doWrite(PluginCall call) {
        new Thread(() -> {
            try {
                JSArray events = call.getArray("events");
                if (events == null) { call.reject("沒有要寫入的事件"); return; }
                long calendarId = call.getData().optLong("calendarId", 0L);
                if (calendarId <= 0) calendarId = findDefaultCalendarId();
                if (calendarId < 0) { call.reject("找不到可寫入的日曆，請確認手機已登入 Google 帳號並開啟日曆同步。"); return; }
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
                // 既有事件去重：標題 + 開始日期
                Set<String> existing = new HashSet<>();
                Uri.Builder builder = CalendarContract.Instances.CONTENT_URI.buildUpon();
                ContentUris.appendId(builder, from - 86400000L);
                ContentUris.appendId(builder, to + 86400000L);
                String[] proj = { CalendarContract.Instances.TITLE, CalendarContract.Instances.BEGIN };
                try (Cursor cursor = getContext().getContentResolver().query(
                        builder.build(), proj,
                        CalendarContract.Instances.CALENDAR_ID + " = ?",
                        new String[] { String.valueOf(calendarId) }, null)) {
                    if (cursor != null) {
                        while (cursor.moveToNext()) {
                            existing.add(cursor.getString(0) + "|" + (cursor.getLong(1) / 86400000L));
                        }
                    }
                }

                int created = 0, skipped = 0, failed = 0;
                String tz = TimeZone.getDefault().getID();
                for (int i = 0; i < events.length(); i++) {
                    JSONObject e = events.getJSONObject(i);
                    String title = e.getString("title");
                    long start = e.getLong("start");
                    long end = e.getLong("end");
                    boolean allDay = e.optBoolean("allDay", false);
                    String key = title + "|" + (start / 86400000L);
                    // 全天事件以 UTC 午夜儲存，另比對 UTC 日期鍵
                    if (existing.contains(key)) { skipped++; continue; }
                    try {
                        ContentValues values = new ContentValues();
                        values.put(CalendarContract.Events.CALENDAR_ID, calendarId);
                        values.put(CalendarContract.Events.TITLE, title);
                        values.put(CalendarContract.Events.DESCRIPTION, e.optString("description", ""));
                        values.put(CalendarContract.Events.DTSTART, start);
                        values.put(CalendarContract.Events.DTEND, end);
                        values.put(CalendarContract.Events.EVENT_TIMEZONE, allDay ? "UTC" : tz);
                        values.put(CalendarContract.Events.ALL_DAY, allDay ? 1 : 0);
                        Uri uri = getContext().getContentResolver().insert(CalendarContract.Events.CONTENT_URI, values);
                        if (uri == null) { failed++; continue; }
                        long eventId = ContentUris.parseId(uri);
                        int reminder = e.optInt("reminderMinutes", 0);
                        if (!allDay && reminder > 0) {
                            ContentValues r = new ContentValues();
                            r.put(CalendarContract.Reminders.EVENT_ID, eventId);
                            r.put(CalendarContract.Reminders.MINUTES, reminder);
                            r.put(CalendarContract.Reminders.METHOD, CalendarContract.Reminders.METHOD_ALERT);
                            getContext().getContentResolver().insert(CalendarContract.Reminders.CONTENT_URI, r);
                        }
                        created++;
                        existing.add(key);
                    } catch (Exception ex) {
                        failed++;
                    }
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
