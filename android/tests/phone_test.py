#!/usr/bin/env python3
"""End-to-end test of the time limits and reminders on an emulator, with a stand-in app in place of Instagram.

Needs a userdebug emulator with app-debug.apk and instagram-standin-debug.apk installed.
Usage: phone_test.py [test name ...]     Set ADB to the adb path. Screenshots go to $SHOTS, if set.
"""
import json
import os
import re
import subprocess
import sys
import time

ADB = os.environ.get("ADB", "adb")
APP = "app.paperlight.reader.debug"
INSTA = "com.instagram.android"
SLOW = float(os.environ.get("SLOW", "1"))  # Multiplies every wait, for slow emulators.


def sh(command):
    return subprocess.run([ADB, "shell", command], capture_output=True, text=True, timeout=90).stdout


def wait_for(what, condition, seconds=20):
    end = time.time() + seconds * SLOW
    while time.time() < end:
        if condition():
            return
        time.sleep(0.5)
    raise AssertionError(f"timed out waiting for {what}; open: {on_top()}, running: {running()}")


def on_top():
    match = re.search(r"mCurrentFocus=.*?([\w.]+)/", sh("dumpsys window | grep mCurrentFocus"))
    return match.group(1) if match else ""


def running():
    return bool(re.search(r"ServiceRecord\{.*LimitsService", sh(f"dumpsys activity services {APP}")))


def covered():
    return f"package={APP} appop=SYSTEM_ALERT_WINDOW" in sh("dumpsys window windows")


def shot(name):
    if os.environ.get("SHOTS"):
        with open(os.path.join(os.environ["SHOTS"], name + ".png"), "wb") as out:
            out.write(subprocess.run([ADB, "exec-out", "screencap", "-p"], capture_output=True, timeout=90).stdout)


def set_up(minutes, agreed=True, usage=True, overlay=True):
    """A phone with these settings, just after Paperlight was opened."""
    sh(f"am force-stop {INSTA}; am force-stop {APP}; input keyevent HOME")
    allow = {True: "allow", False: "deny"}
    sh(f"pm grant {APP} android.permission.POST_NOTIFICATIONS")
    sh(f"appops set {APP} GET_USAGE_STATS {allow[usage]}; appops set {APP} SYSTEM_ALERT_WINDOW {allow[overlay]}")
    xml = f'<map><boolean name="agreed" value="{str(agreed).lower()}" /><int name="minutes:{INSTA}" value="{minutes}" /></map>'
    sh(f"""echo '{xml}' | run-as {APP} sh -c 'mkdir -p shared_prefs; cat > shared_prefs/limits.xml'""")
    open_paperlight()


def open_paperlight():
    sh(f"am start -W -n {APP}/app.paperlight.MainActivity")


def open_insta():
    sh(f"am start -W -n {INSTA}/standin.StandinActivity")


def used_seconds():
    """Time Instagram was open today, from Android's own event list."""
    total, since = 0, None
    now = time.time()
    for line in sh(f"dumpsys usagestats {INSTA} | grep -E 'type=ACTIVITY_(RESUMED|PAUSED|STOPPED)'").splitlines():
        if f"package={INSTA}" not in line:
            continue
        stamp = re.search(r'time="([^"]+)"', line)
        at = time.mktime(time.strptime(stamp.group(1), "%Y-%m-%d %H:%M:%S"))
        if "RESUMED" in line:
            since = since or at
        elif since:
            total, since = total + at - since, None
    return total + (now - since if since else 0)


def limit_just_above_use():
    """A limit in whole minutes that runs out within the next minute or so."""
    return int(used_seconds() // 60) + 1


def test_closes_the_app_when_its_time_is_up_and_again_when_reopened():
    set_up(limit_just_above_use())
    wait_for("the service", running)
    open_insta()
    assert not covered(), "covered before the time was up"
    wait_for("the stop screen", covered, 90)
    shot("time-up")
    wait_for("the home screen", lambda: on_top() != INSTA)
    size = re.search(r"(\d+)x(\d+)", sh("wm size"))
    tap_close(int(size.group(2)))
    wait_for("the stop screen to close", lambda: not covered())
    open_insta()
    wait_for("the stop screen again", covered)
    # Restarting the service must not forget the time already used.
    sh(f"am force-stop {APP}")
    assert not covered()
    open_paperlight()
    open_insta()
    wait_for("the stop screen after a restart", covered)


def tap_close(height):
    """The buttons sit below the middle of the screen; Close is the lower one."""
    for y in range(int(height * 0.52), int(height * 0.72), 60):
        if not covered():
            return
        sh(f"input tap 540 {y}")
        time.sleep(1)


def test_leaves_the_app_alone_below_the_limit():
    set_up(600)
    wait_for("the service", running)
    open_insta()
    time.sleep(8 * SLOW)
    assert not covered() and on_top() == INSTA
    notice = sh("dumpsys notification --noredact | grep 'left today'")
    assert "Instagram: " in notice, notice


def test_does_nothing_without_agreement_permission_or_limit():
    for settings in ({"agreed": False}, {"usage": False}, {"overlay": False}, {"minutes": 0}):
        set_up(**{"minutes": 1, **settings})
        time.sleep(2 * SLOW)
        assert not running(), settings


def test_starts_again_after_the_phone_restarts():
    set_up(600)
    wait_for("the service", running)
    sh(f"am stopservice {APP}/app.paperlight.limits.LimitsService")
    wait_for("the service to stop", lambda: not running())
    sh(f"am broadcast -a android.intent.action.BOOT_COMPLETED -n {APP}/app.paperlight.limits.RestartReceiver")
    wait_for("the service after a restart", running)


def plan_reminders(*items):
    """These reminders, set as if the Today page had asked for them. Each has "in", its minutes from now."""
    now = int(sh("date +%s"))
    for item in items:
        item["time"] = sh(f"date -d @{now + 60 * item.pop('in')} +%H:%M").strip()
        item.setdefault("text", "")
    sh("cmd notification cancel_all 2>/dev/null; input keyevent HOME")
    sh(f"am force-stop {APP}; pm grant {APP} android.permission.POST_NOTIFICATIONS")
    text = json.dumps({"items": items}).replace('"', "&quot;")
    xml = f'<map><string name="plan">{text}</string></map>'
    sh(f"""echo '{xml}' | run-as {APP} sh -c 'mkdir -p shared_prefs; cat > shared_prefs/reminders.xml'""")
    # A restart schedules them, and leaves Paperlight closed.
    sh(f"am broadcast -a android.intent.action.BOOT_COMPLETED -n {APP}/app.paperlight.today.ReminderReceiver")
    return [item["time"] for item in items]


def allow_exact(allowed):
    sh(f"appops set {APP} SCHEDULE_EXACT_ALARM {'allow' if allowed else 'deny'}")


def alarms():
    """Paperlight's reminder alarms, as (HH:MM, window)."""
    text = sh(f"dumpsys alarm | grep -A3 'RTC_WAKEUP.*{APP}'")
    return re.findall(r"origWhen=\S+ (\d\d:\d\d)\S* window=(\S+)", text)


def alarm_times():
    return [at for at, _ in alarms()]


def today():
    return sh("date +%F").strip()


def reminder_shown(title="Time for water"):
    return title in sh(f"dumpsys notification --noredact | grep -A60 'pkg={APP}' | grep android.title")


def test_reminder_arrives_while_paperlight_is_closed_and_opens_it():
    allow_exact(False)
    at, = plan_reminders({"in": 3, "title": "Time for water", "tag": "water"})
    wait_for("the alarm", lambda: at in alarm_times())
    sh(f"am kill {APP}")
    assert not sh(f"pidof {APP}").strip(), "Paperlight is still running"
    assert not reminder_shown()
    wait_for("the reminder", reminder_shown, 300)
    assert at in alarm_times(), "tomorrow's reminder is not set"
    sh("cmd statusbar expand-notifications")
    time.sleep(3 * SLOW)
    shot("reminder")
    sh("uiautomator dump /sdcard/ui.xml")
    spot = re.search(r'text="Time for water"[^>]*bounds="\[(\d+),(\d+)\]', sh("cat /sdcard/ui.xml"))
    assert spot, "the reminder is not in the notification list"
    sh(f"input tap {int(spot.group(1)) + 20} {int(spot.group(2)) + 10}")
    wait_for("Paperlight to open", lambda: "act=app.paperlight.OPEN_TODAY" in sh("dumpsys activity activities"), 30)


def test_only_what_is_still_to_do_and_new_replaces_old():
    """With exact alarms: skips what is done or not for today, and keeps one reminder for each task."""
    allow_exact(True)
    weekday = int(sh("date +%w"))
    first, second, *_ = plan_reminders(
        {"in": 3, "title": "Water one", "tag": "water"},
        {"in": 5, "title": "Water two", "tag": "water"},
        {"in": 5, "title": "Workout", "tag": "gym", "days": [weekday]},
        {"in": 3, "title": "Not today", "tag": "am", "days": [(weekday + 2) % 7]},
        {"in": 3, "title": "Already done", "tag": "pm", "doneDay": today()},
    )
    wait_for("the exact alarm", lambda: (first, "0") in alarms())
    wait_for("the first reminder", lambda: reminder_shown("Water one"), 100)
    late = int(sh("date +%s")) - int(sh(f"date -d {first} +%s"))
    assert late < 60, f"{late} seconds late"
    wait_for("the alarm after it", lambda: (second, "0") in alarms())
    wait_for("the second reminders", lambda: reminder_shown("Water two") and reminder_shown("Workout"), 100)
    for title in ("Water one", "Not today", "Already done"):
        assert not reminder_shown(title), title


def test_a_note_comes_on_its_own_day_only():
    allow_exact(True)
    tomorrow = sh("date -d @$(( $(date +%s) + 86400 )) +%F").strip()
    at, _ = plan_reminders(
        {"in": 3, "title": "Note for today", "tag": "note", "date": today(), "id": "note/n1/a"},
        {"in": 3, "title": "Note for tomorrow", "tag": "other", "date": tomorrow, "id": "note/n2/b"},
    )
    wait_for("the alarm", lambda: (at, "0") in alarms())
    sh(f"am kill {APP}")
    wait_for("the note", lambda: reminder_shown("Note for today"), 100)
    assert not reminder_shown("Note for tomorrow")
    wait_for("tomorrow's alarm", lambda: (at, "0") in alarms())


def test_keeps_a_backup_when_exact_alarms_are_taken_away():
    allow_exact(True)
    at, = plan_reminders({"in": 30, "title": "Time for water", "tag": "water"})
    wait_for("the exact alarm", lambda: (at, "0") in alarms())
    allow_exact(False)
    time.sleep(3 * SLOW)
    assert at in alarm_times() and (at, "0") not in alarms(), alarms()


if __name__ == "__main__":
    chosen = sys.argv[1:] or [name for name in globals() if name.startswith("test_")]
    failed = 0
    for name in chosen:
        started = time.time()
        try:
            globals()[name]()
            print(f"PASS {name} ({time.time() - started:.0f}s)", flush=True)
        except Exception as problem:
            failed += 1
            shot("failed-" + name)
            print(f"FAIL {name}: {problem!r}", flush=True)
    sys.exit(bool(failed))
