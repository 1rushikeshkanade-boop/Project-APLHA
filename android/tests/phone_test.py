#!/usr/bin/env python3
"""End-to-end test of the limits on an emulator, with the stand-in app in place of Instagram.

Needs a userdebug emulator with app-debug.apk and instagram-standin-debug.apk installed.
Usage: phone_test.py [test name ...]     Set ADB to the adb path. Screenshots go to $SHOTS, if set.
"""
import os
import re
import subprocess
import sys
import time

ADB = os.environ.get("ADB", "adb")
APP = "app.paperlight.reader.debug"
INSTA = "com.instagram.android"
SERVICE = f"{APP}/app.paperlight.limits.LimitsService"
PREFS = f"/data/data/{APP}/shared_prefs/limits.xml"
SLOW = float(os.environ.get("SLOW", "1"))  # Multiplies every wait, for slow emulators.


def sh(command):
    return subprocess.run([ADB, "shell", command], capture_output=True, text=True, timeout=90).stdout


def wait_for(what, condition, seconds=20):
    end = time.time() + seconds * SLOW
    while time.time() < end:
        if condition():
            return
        time.sleep(0.5)
    raise AssertionError(f"timed out waiting for {what}; {numbers()}")


def numbers():
    xml = sh(f"cat {PREFS}")
    found = dict(re.findall(r'<(?:int|long|boolean) name="([^"]+)" value="([^"]+)"', xml))
    return {k: (v == "true") if v in ("true", "false") else int(v) for k, v in found.items()}


def reels():
    return numbers().get("today:reels", 0)


def set_up(**settings):
    """Starts from known settings: stops both apps, writes the settings file, and switches the service on."""
    sh("settings delete secure enabled_accessibility_services")
    sh(f"am force-stop {INSTA}; am force-stop {APP}")
    today = sh("date +%F").strip()
    rows = [f'<string name="date">{today}</string>']
    for name, value in {"agreed": True, **settings}.items():
        name = name.replace("__", ":")
        kind = "boolean" if isinstance(value, bool) else "long" if ":ms:" in name else "int"
        rows.append(f'<{kind} name="{name}" value="{str(value).lower()}" />')
    xml = "<map>" + "".join(rows) + "</map>"
    # Written as the app itself, so that Android lets the app read it and write to it.
    sh(f"""echo '{xml}' | run-as {APP} sh -c 'rm -rf shared_prefs; mkdir shared_prefs; cat > shared_prefs/limits.xml'""")
    sh(f"settings put secure enabled_accessibility_services {SERVICE}; settings put secure accessibility_enabled 1")
    wait_for("the service", lambda: SERVICE in sh("dumpsys accessibility | grep -A3 'Bound services'")
             or "Paperlight app limits" in sh("dumpsys accessibility | grep 'Bound services'"))


def open_insta(screen):
    sh(f"am start -W -n {INSTA}/standin.StandinActivity --es screen {screen}")


def next_page():
    sh("input keyevent PAGE_DOWN")
    time.sleep(1.2 * SLOW)


def on_top():
    match = re.search(r"mCurrentFocus=.*?([\w.]+)/", sh("dumpsys window | grep mCurrentFocus"))
    return match.group(1) if match else ""


def overlays():
    return len(re.findall(r"ty=ACCESSIBILITY_OVERLAY|ty=2032", sh("dumpsys window windows")))


def shot(name):
    if os.environ.get("SHOTS"):
        with open(os.path.join(os.environ["SHOTS"], name + ".png"), "wb") as out:
            out.write(subprocess.run([ADB, "exec-out", "screencap", "-p"], capture_output=True, timeout=90).stdout)


def count_in(screen):
    set_up(reelLimit=0)
    open_insta(screen)
    wait_for("the first reel", lambda: reels() == 1)
    for expected in (2, 3, 4):
        next_page()
        wait_for(f"reel {expected}", lambda: reels() == expected, 8)
    assert overlays() == 1, "the counter should be on screen"
    shot(f"counter-{screen}")


def test_counts_reels_in_a_list():
    count_in("list")


def test_counts_reels_in_a_pager():
    count_in("pager")


def test_holding_a_reel_half_way_is_counted_once():
    set_up()
    open_insta("list")
    wait_for("the first reel", lambda: reels() == 1)
    touches = [("DOWN", 1900), ("MOVE", 1500), ("MOVE", 1100), ("MOVE", 800)]
    sh("; ".join(f"input motionevent {kind} 540 {y}" for kind, y in touches))
    time.sleep(3)  # Held between two reels, longer than any normal swipe.
    sh("input motionevent MOVE 540 500; input motionevent UP 540 500")
    wait_for("the page to settle", lambda: reels() == 2, 10)
    time.sleep(2 * SLOW)
    assert reels() == 2, reels()


def test_going_back_up_is_not_counted():
    set_up()
    open_insta("list")
    wait_for("the first reel", lambda: reels() == 1)
    next_page()
    next_page()
    wait_for("three reels", lambda: reels() == 3)
    sh("input keyevent PAGE_UP")
    time.sleep(3 * SLOW)
    assert reels() == 3, reels()


def test_feed_is_not_counted():
    set_up()
    open_insta("feed")
    for _ in range(3):
        next_page()
    time.sleep(2 * SLOW)
    assert reels() == 0, reels()
    assert overlays() == 0


def test_stops_at_the_reel_limit_and_when_reopened():
    set_up(reelLimit=3)
    open_insta("list")
    wait_for("the first reel", lambda: reels() == 1)
    next_page()
    next_page()
    wait_for("the limit", lambda: reels() == 3)
    assert overlays() == 1, "the last allowed reel can still be watched"
    shot("at-limit")
    next_page()
    time.sleep(4 * SLOW)
    shot("reels-done")
    assert reels() == 3 and overlays() == 1, (reels(), overlays())
    sh("input tap 540 200")  # Outside the card, which closes it.
    wait_for("the card to close", lambda: overlays() == 0)
    open_insta("list")
    wait_for("reels to be closed again", lambda: overlays() == 1)
    assert reels() == 3


def test_closes_the_app_when_its_time_is_up():
    set_up(countReels=False, **{f"minutes__{INSTA}": 1, f"today__ms__{INSTA}": 52_000})
    open_insta("feed")
    wait_for("time to be counted", lambda: numbers()[f"today:ms:{INSTA}"] > 53_000)
    wait_for("Instagram to close", lambda: on_top() != INSTA, 30)
    time.sleep(2)
    shot("time-done")
    assert overlays() == 1
    open_insta("feed")
    wait_for("Instagram to close again", lambda: on_top() != INSTA)


def test_time_stops_when_the_app_is_not_on_screen():
    set_up(countReels=False, **{f"minutes__{INSTA}": 60})
    open_insta("feed")
    wait_for("time to be counted", lambda: numbers().get(f"today:ms:{INSTA}", 0) > 2_000)
    sh("input keyevent HOME")
    time.sleep(4 * SLOW)
    before = numbers()[f"today:ms:{INSTA}"]
    time.sleep(6)
    assert numbers()[f"today:ms:{INSTA}"] == before


def test_does_nothing_without_consent():
    set_up(agreed=False, reelLimit=1)
    open_insta("list")
    next_page()
    next_page()
    time.sleep(2 * SLOW)
    assert reels() == 0 and overlays() == 0


def test_yesterdays_numbers_are_cleared():
    set_up(reelLimit=5, today__reels=5)
    sh(f"am force-stop {APP}")
    sh("settings delete secure enabled_accessibility_services")
    sh(f"sed -i 's/>20[0-9-]*</>2020-01-01</' {PREFS}")
    sh(f"settings put secure enabled_accessibility_services {SERVICE}")
    time.sleep(3 * SLOW)
    open_insta("list")
    wait_for("a fresh count", lambda: reels() == 1)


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
